/**
 * Was Kachel (`SessionTile.vue`) und Kopfzeile (`SessionHeader.vue`) über eine
 * Session sagen: Titel, Status, Herkunft, Subagents und, auf der Kachel, die
 * Fläche, solange das Terminal kein Bild hat. Reine Funktionen; die Texte
 * kommen in der Sprache der App. Beide Stellen nehmen dieselben Regeln, damit
 * eine Session überall gleich heißt.
 */
import type { Session, SessionStatus, Subagent } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { connectingLine, failureLine, isComplete, stepLine, type Build } from './start-steps'
import { originWord, sessionStatusWord, subagentLabel, subagentName, titleOf } from './status'

/** Ist der Ort bekannt, geht die Session auf: als Terminal oder als Leseansicht. */
export function canOpen(session: Pick<Session, 'location'>): boolean {
  return session.location !== undefined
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

/**
 * Die Herkunft auf der Kachel. Leer, wenn sich nichts sagen lässt, statt „–“:
 * Auf vielen Kacheln wäre der Strich nur Rauschen (sessions/40). Leer auch bei
 * einer startenden Session. Die Kopfzeile nimmt `originWord` mit „–“.
 */
export function tileOrigin(session: Pick<Session, 'origin' | 'location'>, provisional: boolean): string {
  // Dieselbe Bedingung wie in `originWord`: Ohne sie sagte es nur „unbekannt“.
  if (provisional || (!session.origin && session.location !== 'background')) return ''
  return originWord(session)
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

/** „3 Subagents“ für die Kopfzeile; leer ohne Subagents. */
export function subagentCount(subagents: readonly Subagent[] | undefined): string {
  const count = subagents?.length
  return count ? m().environment.sessionHeader.subagentCount(count) : ''
}

/**
 * Der Tooltip zur Zahl in der Kopfzeile: je Subagent eine Zeile mit Name und
 * Status. Die Namen stammen vom Model, darum nur als Text.
 */
export function subagentTooltip(subagents: readonly Subagent[] | undefined): string | undefined {
  return subagents?.map((subagent) => `${subagentName(subagent)} · ${subagentLabel(subagent.status)}`).join('\n')
}
