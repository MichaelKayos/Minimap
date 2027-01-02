/**
 * Was Kachel (`SessionTile.vue`), Kopfzeile (`SessionHeader.vue`) und Fußzeile
 * (`SessionFooter.vue`) über eine Session sagen: Titel, Status, Herkunft, Subagents und, auf der Kachel, die
 * Fläche, solange das Terminal kein Bild hat. Reine Funktionen; die Texte
 * kommen in der Sprache der App. Alle Stellen nehmen dieselben Regeln, damit
 * eine Session überall gleich heißt.
 */
import type { SessionId } from '../../../shared/brands'
import type { Session, SessionStatus, Subagent } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { connectingLine, failureLine, isComplete, stepLine, type Build } from './start-steps'
import {
  starterWord,
  originIcon,
  originTitle,
  originWord,
  sessionStatusWord,
  subagentLabel,
  subagentName,
  titleOf
} from './status'

/**
 * Ist der Ort bekannt, geht die Session auf: als Terminal oder als Leseansicht. Eine native immer: Nach einem Abriss ist
 * ihr Ort offen, weil ihr Lauf vielleicht noch schreibt, ihr Verlauf liegt trotzdem hier (remote-control/46).
 */
export function canOpen(session: Pick<Session, 'location' | 'kind'>): boolean {
  return session.location !== undefined || session.kind === 'native'
}

/** Die Session geht auf: Ihr Ort ist bekannt, oder ihr Terminal hängt hier schon an (auch mit Fehler). */
export function openable(
  session: Pick<Session, 'location' | 'kind'> & { id: string },
  openIds: readonly string[]
): boolean {
  return canOpen(session) || openIds.includes(session.id)
}

/**
 * Die Session zur ID aus der Liste, die eine Komponente bekommt. Nur die genaue ID zählt (anders
 * als `sessionByAnyId`); fehlt sie in der Liste, `undefined`.
 */
export function sessionOf<T extends Pick<Session, 'id'>>(
  sessions: readonly T[],
  id: string | undefined
): T | undefined {
  return sessions.find((session) => session.id === id)
}

/** Eine neue Session „startet“, bis ihr Terminal das erste Bild zeigt (L2, L5, T7). */
export function isStarting(build: Build | undefined): boolean {
  return !!build?.fresh && !isComplete(build)
}

/**
 * Der Aufbau scheiterte. `startFailed`: Die neue Session ohne ID scheiterte
 * schon beim Start, bevor es einen Aufbau mit ID gab. Wartet die Vorbereitung
 * auf Zustimmung (Q34), steht das wie ein Fehler im Aufbau und im Start („setup-approval“);
 * gescheitert ist sie nicht.
 */
export function hasFailed(build: Build | undefined, startFailed: boolean): boolean {
  if (build?.steps.some((step) => step.state === 'asking')) return false
  return build?.failure !== undefined || startFailed
}

/**
 * Das Wort für den Status: „gescheitert“, wenn der Start scheiterte, „startet“,
 * bis die Erkennung den Status einer neuen Session kennt, sonst das Wort zum
 * Status. Kein „–“ dazwischen.
 */
export function startStatusText(
  status: SessionStatus | undefined,
  build: Build | undefined,
  state: { starting: boolean; failed: boolean }
): string {
  const words = m().environment.common
  if (state.failed && state.starting) return words.startFailed
  if (state.starting || (build?.fresh && !status)) return words.starting
  return sessionStatusWord(status)
}

/**
 * Wie die Session heißt: ihr Titel, bis dahin der gewünschte Name, bei einer
 * neuen Session sonst „Neue Session“, nie „–“ (L3). `isNew`: Die Session ist
 * neu, auch wenn ihr Aufbau das nicht (mehr) sagt.
 */
export function startTitle(
  session: Pick<Session, 'title' | 'lastMessage' | 'recentMessages'> | undefined,
  build: Build | undefined,
  isNew: boolean
): string {
  return session?.title || build?.name || (isNew || build?.fresh ? m().environment.common.newSession : titleOf(session))
}

/** Was die Terminal-Fläche der Kachel zeigt, solange es kein Bild gibt. */
interface TileSurface {
  text: string
  /** Gescheitert: mit „Erneut versuchen“. */
  retry: boolean
}

/**
 * Die Fläche der Kachel (T1): den Fehler mit „Erneut versuchen“, „Wartet auf
 * Verbindung …“, solange das Terminal auf seine Reihe wartet, das Verbinden ohne
 * Aufbau oder den laufenden Schritt. Nur hier, einmal (T15). `undefined`: Die
 * Kachel hat keine Fläche, oder das Terminal zeigt sein Bild.
 */
export function tileSurface(input: {
  hasSurface: boolean
  build: Build | undefined
  failed: boolean
  queued: boolean
}): TileSurface | undefined {
  const { build } = input
  if (!input.hasSurface) return undefined
  if (input.failed && build) return { text: failureLine(build), retry: true }
  if (input.queued) return { text: m().environment.terminal.waitingForTurn, retry: false }
  if (!build) return { text: connectingLine(), retry: false }
  return isComplete(build) ? undefined : { text: stepLine(build), retry: false }
}

/** Woher die Kachel ihr Terminal kennt (`useTerminalsStore()`). */
interface TileTerminals {
  openIds: readonly SessionId[]
  builds: ReadonlyMap<SessionId, Build>
  /** Der Start einer neuen Session ohne ID. */
  newSession: { build: Build; failure?: unknown } | undefined
  /** Das Terminal wartet, bis es anhängen darf. */
  waitsForTurn: (id: SessionId) => boolean
}

/**
 * Das Terminal auf der Kachel einer Session (infrastructure/27): ob es eins gibt, sein Aufbau (ohne ID
 * der des Starts), ob sie startet oder scheiterte, und was die Terminal-Fläche zeigt, solange es
 * kein Bild gibt (T1). Eine Fläche hat die Kachel, sobald es ein Terminal gibt oder die Session
 * startet (`provisional`).
 */
export function tileTerminal(id: SessionId | '', provisional: boolean, terminals: TileTerminals) {
  const hasTerminal = !!id && terminals.openIds.includes(id)
  const build = id ? terminals.builds.get(id) : terminals.newSession?.build
  const hasSurface = hasTerminal || provisional
  const failed = hasFailed(build, !id && !!terminals.newSession?.failure)
  const queued = !!id && terminals.waitsForTurn(id)
  const surface = tileSurface({ hasSurface, build, failed, queued })
  return { hasTerminal, hasSurface, build, starting: isStarting(build), failed, surface }
}

/**
 * Die Herkunft auf der Kachel. Leer, wenn sich nichts sagen lässt, statt „–“:
 * Auf vielen Kacheln wäre der Strich nur Rauschen (sessions/40). Leer auch bei
 * einer startenden Session.
 */
export function tileOrigin(
  session: Pick<Session, 'origin' | 'location'> & Partial<Pick<Session, 'starter' | 'automatic'>>,
  provisional: boolean
): string {
  // Dieselbe Bedingung wie in `originWord`: Ohne sie sagte es nur „unbekannt“.
  if (provisional || (!session.origin && session.location !== 'background' && !session.automatic && !session.starter))
    return ''
  return originWord(session)
}

/**
 * Die Herkunft auf der Kachel mit Symbol und Tooltip; fehlt bei nativen Sessions und wenn
 * sich nichts sagen lässt (`tileOrigin`). Mit Symbol erklärt der Tooltip die Herkunft,
 * sonst wiederholt er das Wort.
 */
export function tileOriginLine(
  session: Pick<Session, 'origin' | 'location'> & Partial<Pick<Session, 'starter' | 'automatic' | 'kind'>>,
  provisional: boolean
): { icon: ReturnType<typeof originIcon>; text: string; title: string } | undefined {
  if (session.kind === 'native') return undefined
  const icon = originIcon(session)
  const text = tileOrigin(session, provisional)
  return text ? { icon, text, title: icon ? originTitle(session) : text } : undefined
}

/**
 * Die Herkunft in der Fußzeile einer Session (sessions/65); leer, wenn sich
 * nichts sagen lässt, wie auf der Kachel (`tileOrigin`): Eine fehlende Angabe
 * fehlt ganz, ohne „–“. Im Worktree stehen Worktree und Branch an ihrer Stelle
 * (Clickdummy worktree-management); eine Session des Autopiloten behält dort
 * den Zusatz „automatisch“ (always-on-agents/06).
 */
export function footerOrigin(
  session: Pick<Session, 'origin' | 'location'> & Partial<Pick<Session, 'starter' | 'automatic'>>,
  inWorktree: boolean
): string {
  if (!inWorktree) return tileOrigin(session, false)
  return starterWord(session, m().status)
}

/**
 * Was die Kachel ohne Terminal-Fläche sagt: bei einer Session, die anderswo
 * läuft (`elsewhere`), wo sie läuft (`note`) und dazu ihre letzten Nachrichten
 * (`text`, leer ohne Verlauf); läuft sie nirgends mehr (`transcript`), nur die
 * Nachrichten. Wie eine Session im Terminal live erscheint, sagt der Hinweis
 * über dem Raster einmal für alle (Q4). `undefined`: nichts zu sagen.
 */
export function tileSummary(
  session: Pick<Session, 'kind' | 'location' | 'hostApp' | 'recentMessages'>
): { kind: 'elsewhere' | 'transcript'; note?: string; text: string } | undefined {
  const words = m().environment.tile
  const messages = session.recentMessages?.join('\n') ?? ''
  if (session.kind === 'native') return { kind: 'transcript', text: messages }
  if (session.location === 'app') return { kind: 'elsewhere', note: words.otherWindow, text: messages }
  if (session.hostApp) return { kind: 'elsewhere', note: words.runsInHostApp(session.hostApp), text: messages }
  if (session.location === 'terminal') return { kind: 'elsewhere', note: words.inTerminal, text: messages }
  if (session.location === 'nowhere') return { kind: 'transcript', text: messages || words.noHistory }
  return undefined
}

/** So lange atmet eine Kachel, die dich braucht, einmal ein und aus. */
export const PULSE_MS = 2800

/**
 * Atmen nur bei „braucht dich“ (app-rahmen/21, Q1), und alle Kacheln im selben
 * Takt: Die Verzögerung setzt jede Kachel auf die Wanduhr `now`, statt beim
 * Einhängen neu zu beginnen (F9).
 */
export function pulseDelay(status: SessionStatus | undefined, now: number): string | undefined {
  return status === 'needs-you' ? `${-(now % PULSE_MS)}ms` : undefined
}

/** „3 Subagents“ für die Fußzeile; leer ohne Subagents. */
export function subagentCount(subagents: readonly Subagent[] | undefined): string {
  const count = subagents?.length
  return count ? m().environment.sessionFooter.subagentCount(count) : ''
}

/**
 * Der Tooltip zur Zahl in der Fußzeile: je Subagent eine Zeile mit Name und
 * Status. Die Namen stammen vom Model, darum nur als Text.
 */
export function subagentTooltip(subagents: readonly Subagent[] | undefined): string | undefined {
  return subagents?.map((subagent) => `${subagentName(subagent)} · ${subagentLabel(subagent.status)}`).join('\n')
}
