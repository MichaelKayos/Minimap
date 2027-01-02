/**
 * Welche Sessions das Handy sieht und was es von einer erfährt (remote-control/08): die Zeile der Liste und der Stand,
 * den Zeile und geöffnete Session teilen. Ohne Pfade des Rechners.
 */
import { DEFAULT_PROVIDER_ID } from '../agent-provider'
import { worktreeName } from '../git/worktrees'
import { sessionRank, type Session } from '../session'
import { startOf } from '../util/cut-text'
import type { RemoteRow, RemoteView } from './index'

/** Eine Session mit ihrem Projekt; `open`: Es hat ein Fenster. */
export interface ShownSession {
  environment: { name: string }
  open: boolean
  session: Session
  idea?: RemoteRow['idea']
  asks?: RemoteRow['asks']
  gist?: string
}

const WAITING_CHARS = 200
const TITLE_CHARS = 100
const GIST_CHARS = 160

/** Ob das Handy die Session sehen darf: eine laufende, die niemand archiviert oder ausgeblendet hat. */
export function visible({ archived, status, location, worktreeRemoved, kind, unclear }: Session): boolean {
  if (kind === 'native' && unclear) return !archived && !worktreeRemoved
  return !archived && status !== 'ended' && location !== 'nowhere' && !worktreeRemoved && !!(status || location)
}

/** Was eine Session über das Öffnen und Schließen von Projekten hinweg erkennt. */
export const identityOf = ({ kind, id }: Pick<Session, 'kind' | 'id'>): string =>
  JSON.stringify([kind ?? 'terminal', id])

/** Wo die Session läuft, in den Wörtern der Handyseite; ohne festgestellten Ort nichts. */
function placeOf({ kind, location, hostApp }: Session): RemoteRow['place'] {
  if (kind === 'native') return 'chat'
  if (location === 'app') return 'terminal'
  if (location === 'terminal') return hostApp ?? 'external'
  return location === 'background' ? 'background' : undefined
}

/** Wo sie läuft und worauf sie wartet, für die Zeile und die geöffnete Session. */
export function stateOf(session: Session): Pick<RemoteRow, 'place' | 'waitingFor' | 'limitUntil'> {
  const { waitingFor, limitUntil } = session
  const place = placeOf(session)
  return {
    ...(place && { place }),
    ...(waitingFor && { waitingFor: startOf(waitingFor, WAITING_CHARS) }),
    ...(limitUntil !== undefined && { limitUntil })
  }
}

/** Eine Übergabe steht im Auftrag unter seiner ersten Zeile; als Titel genügt diese. */
const titleOf = ({ id, title, lastMessage }: Session): string =>
  title?.trim().split('\n', 1)[0] || (lastMessage && startOf(lastMessage, TITLE_CHARS)) || id.slice(0, 8)

/** Die Zeile der Session unter der Kennung `id`, wie sie zum Zeitpunkt `now` aussieht. */
export function rowOf(
  id: string,
  { session, environment, open, idea, asks, gist }: ShownSession,
  now: number
): RemoteRow {
  const { kind, providerId, status, lastActivity, worktree } = session
  return {
    id,
    kind: kind ?? 'terminal',
    project: environment.name,
    provider: providerId ?? DEFAULT_PROVIDER_ID,
    ...(session.unclear && { unclear: true as const }),
    status: status ?? 'running',
    title: titleOf(session),
    ...stateOf(session),
    ...(!open && { closed: true }),
    ...(idea && { idea }),
    ...(asks && { asks }),
    ...(worktree && { worktree: worktreeName(worktree) }),
    ...(gist && { gist: startOf(gist, GIST_CHARS) }),
    // Als Dauer statt als Zeitpunkt: Die Uhr des Handys kann anders gehen.
    ...(lastActivity > 0 && { quietMs: Math.max(0, now - lastActivity) })
  }
}

/** Was wartet zuerst, darin die jüngste Aktivität. */
export function inOrder<T extends ShownSession>(shown: readonly T[]): T[] {
  const rank = ({ session }: T) => sessionRank[session.status ?? 'running']
  return [...shown].sort((a, b) => rank(a) - rank(b) || b.session.lastActivity - a.session.lastActivity)
}

/** Ob sich aus diesem Stand fortsetzen lässt: eine fremde Session eines offenen Projekts, die das Handy nur liest. */
export const continuable = ({ open, session }: ShownSession, { closed, terminal }: RemoteView): boolean =>
  open && !closed && !terminal && session.kind !== 'native'
