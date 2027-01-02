/** Der erste Eintrag einer Session im Register (`session-register.ts`), bevor der Anbieter etwas über sie sagt. */
import * as v from 'valibot'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { SessionRecord } from '../../shared/sessions/session-record'

export type SessionStart = Pick<SessionRecord, 'kind' | 'place' | 'holder'> & {
  handle?: SessionId
  provider: string
  account?: string | undefined
  terminalId?: string | undefined
  title?: string | undefined
  createdAt?: number | undefined
  origin?: SessionRecord['origin'] | undefined
  /** Startet Minimap sie, oder stand sie nur in einer Liste? */
  own?: boolean | undefined
}

/** `writer`: Er meldete sich, bevor es den Eintrag gab. */
export function startedRecord(
  { provider, account, terminalId, kind, place, holder, origin, own, title, createdAt }: SessionStart,
  { id, writer, at }: { id: SessionId; writer: SessionRecord['writer']; at: number }
): SessionRecord {
  return {
    id,
    kind,
    place,
    holder,
    backend: { provider, handles: [id], ...(account && { account }), ...(terminalId && { terminalId }) },
    origin: origin ?? {},
    ...(own !== undefined && { own }),
    title: title ?? '',
    createdAt: Math.trunc(createdAt ?? at),
    updatedAt: 0,
    seq: 0,
    lifecycle: 'starting',
    activity: 'unknown',
    source: kind === 'native' ? 'harness' : 'provider-poll',
    fence: writer?.fence ?? 0,
    writer,
    observers: []
  }
}

export type SessionChange = Partial<
  Pick<
    SessionRecord,
    | 'title'
    | 'activity'
    | 'lifecycle'
    | 'reason'
    | 'writer'
    | 'fence'
    | 'observers'
    | 'backend'
    | 'origin'
    | 'own'
    | 'place'
    | 'holder'
  >
>

export type TerminalStart = {
  terminalId: string
  environment: AbsolutePath
  cwd: string
  handle?: SessionId
  provider: string
  kind: 'shell' | 'terminal'
  owner: string
}

export function backgroundStart(
  id: SessionId,
  environment: string,
  folder: string,
  provider: string
): SessionStart | undefined {
  const root = v.safeParse(absolutePathSchema, environment)
  const cwd = v.safeParse(absolutePathSchema, folder)
  if (!root.success || !cwd.success) return
  return {
    handle: id,
    provider,
    kind: 'terminal',
    place: { environment: root.output, cwd: cwd.output },
    holder: 'external',
    origin: { source: 'app' },
    own: true
  }
}
