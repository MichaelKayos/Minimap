/**
 * Die Wörter für Status, Subagent-Status und Herkunft, in der Sprache der App.
 * Die Farben stehen in `status.css`. Funktionen statt Tabellen: Sie folgen einem
 * Wechsel der Sprache. Fehlt ein Wert, ist das Wort leer: kein „–“ (L3).
 */
import type { Origin, Session, SessionStatus, Subagent, SubagentStatus } from '../../../shared/session'
import type { StopPhase } from '../../../shared/session-progress'
import { sessionTitle } from '../../../shared/session-title'
import { startText } from '../composables/use-start-i18n'
import { limitWord } from '../util/limit-word'

export function stopPhaseLabel(phase: StopPhase): string {
  return startText().status.stopPhase[phase]
}

/**
 * Wird die Session gerade beendet, steht statt des Statusworts „wird beendet …“
 * mit Kreis, der Tooltip nennt den Schritt. Sonst `undefined`.
 */
export function endingStatus(phase: StopPhase | undefined): { text: string; title: string } | undefined {
  return phase && { text: startText().status.ending, title: stopPhaseLabel(phase) }
}

export function subagentLabel(status: SubagentStatus): string {
  return startText().status.subagent[status]
}

/** Wie ein Subagent heißt, „Subagent“, solange sein Name fehlt. */
export function subagentName(subagent: Pick<Subagent, 'name'>): string {
  return subagent.name.trim() || startText().status.unnamedSubagent
}

/** Die Klasse, die einem Element die Statusfarbe gibt. */
export function statusClass(status: SessionStatus | undefined): string | undefined {
  return status && `status-${status}`
}

/** Das Wort für den Status, leer, wenn er fehlt. */
export function sessionStatusWord(status: SessionStatus | undefined): string {
  return status ? startText().status.session[status] : ''
}

/** Das Wort hinter einer Zahl, grammatisch passend: „2 brauchen dich“, „3 laufen“. */
export function statusCountWord(status: SessionStatus, count: number): string {
  return startText().status.sessionCount[status](count)
}

/** Der Satz aus dem Glossar zum Status, für den Tooltip (U12). */
export function statusHint(status: SessionStatus | undefined): string | undefined {
  return status && startText().status.sessionHint[status]
}

type Waiting = Pick<Session, 'status' | 'waitingFor' | 'limitUntil'>

/** Worauf eine Session wartet, die dich braucht. Sonst nichts. */
export function waitingWord(session: Waiting | undefined): string | undefined {
  if (session?.status !== 'needs-you' || !session.waitingFor) return undefined
  if (session.waitingFor === 'rate-limited') return limitWord({ until: session.limitUntil })
  const words = startText().status.waitingFor
  const known = words[session.waitingFor as keyof typeof words]
  return typeof known === 'string' ? known : words.other(session.waitingFor)
}

/** Der Tooltip am Status: der Satz aus dem Glossar, bei *braucht dich* dazu der Grund. */
export function sessionStatusTitle(session: Waiting): string | undefined {
  const hint = statusHint(session.status)
  const waiting = waitingWord(session)
  return hint && waiting ? `${hint}\n${waiting}` : hint
}

/** Wie die Session heißt, nie „–“ (L3, U17). */
export function titleOf(session: Pick<Session, 'title' | 'lastMessage' | 'recentMessages'> | undefined): string {
  return sessionTitle(session, startText().environment.common.untitled)
}

type SessionOrigin = Pick<Session, 'origin' | 'location'> & Partial<Pick<Session, 'starter' | 'automatic'>>
export function starterWord(session: Partial<Pick<Session, 'starter' | 'automatic'>>, words = startText().status) {
  return session.starter ? words.starter[session.starter] : session.automatic ? words.originAutomatic : ''
}
type OriginIcon = 'app' | 'code' | 'terminal' | 'layers'

const originIcons: Record<Origin, OriginIcon> = { app: 'app', vscode: 'code', cli: 'terminal' }

/** Das Symbol (nach `AppIcon`) zur Angabe. Ohne Herkunft das für den Hintergrund. */
export function originIcon({ origin, location }: SessionOrigin): OriginIcon | undefined {
  if (origin) return originIcons[origin]
  return location === 'background' ? 'layers' : undefined
}

/**
 * Woher die Session kommt, bei Hintergrund-Sessions mit dem Zusatz „Hintergrund“,
 * bei Sessions des Autopiloten mit „automatisch“ (always-on-agents/06, Q17).
 * „–“, wenn sich nichts sagen lässt, wie zuvor beim Ort: So hat es der Nutzer
 * für die Herkunft entschieden (.scratch/sessions/issues/36-herkunft-im-raster.md),
 * abweichend von L3. Alle Stellen der Oberfläche nehmen diesen Text.
 */
export function originWord({ origin, location, automatic, starter }: SessionOrigin): string {
  const words = startText().status
  const word = [
    origin && words.origin[origin],
    location === 'background' && words.originBackground,
    starterWord({ starter, automatic }, words)
  ]
    .filter(Boolean)
    .join(' · ')
  return word || '–'
}

/**
 * Die zweite Zeile einer Session im Umschalter: Wartet sie auf den Nutzer, ihre
 * letzte Nachricht, sonst Herkunft und Modell.
 */
export function switcherDetail(
  session: Pick<Session, 'status' | 'lastMessage' | 'origin' | 'location' | 'model'> &
    Partial<Pick<Session, 'starter' | 'automatic'>>
): string {
  if (session.status === 'needs-you' && session.lastMessage) return session.lastMessage
  return [originWord(session), session.model].filter(Boolean).join(' · ')
}

/** Der Tooltip zur Angabe. */
export function originTitle({ origin, location }: SessionOrigin): string {
  const words = startText().status
  const background = location === 'background' ? words.originBackgroundHint : undefined
  const from = origin && words.originHint[origin]
  return [from, background].filter(Boolean).join(' ') || words.originUnknown
}
