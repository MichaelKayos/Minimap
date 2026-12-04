/**
 * Die Wörter für Status, Subagent-Status und Ort, in der Sprache der App. Die
 * Farben stehen in `status.css`. Funktionen statt Tabellen: Sie folgen einem
 * Wechsel der Sprache. Fehlt ein Wert, ist das Wort leer: kein „–“ (L3).
 */
import type { Session, SessionLocation, SessionStatus, Subagent, SubagentStatus } from '../../shared/session'
import type { StopPhase } from '../../shared/session-progress'
import { sessionTitle } from '../../shared/session-title'
import { m } from './i18n'

export function stopPhaseLabel(phase: StopPhase): string {
  return m().status.stopPhase[phase]
}

export function subagentLabel(status: SubagentStatus): string {
  return m().status.subagent[status]
}

/** Wie ein Subagent heißt, „Subagent“, solange sein Name fehlt. */
export function subagentName(subagent: Pick<Subagent, 'name'>): string {
  return subagent.name.trim() || m().status.unnamedSubagent
}

/** Die Klasse, die einem Element die Statusfarbe gibt. */
export function statusClass(status: SessionStatus | undefined): string | undefined {
  return status && `status-${status}`
}

/** Das Wort für den Status, leer, wenn er fehlt. */
export function statusWord(status: SessionStatus | undefined): string {
  return status ? m().status.session[status] : ''
}

/** Der Satz aus dem Glossar zum Status, für den Tooltip (U12). */
export function statusHint(status: SessionStatus | undefined): string | undefined {
  return status && m().status.sessionHint[status]
}

/** Das Wort für den Ort. „nirgends“ und ein fehlender Ort bleiben leer (U12). */
export function locationWord(location: SessionLocation | undefined): string {
  return location && location !== 'nowhere' ? m().status.location[location] : ''
}

/** Der Satz zum Ort, für den Tooltip. */
export function locationHint(location: SessionLocation | undefined): string | undefined {
  return location && m().status.locationHint[location]
}

/** Wie die Session heißt, nie „–“ (L3, U17). */
export function titleOf(session: Pick<Session, 'title' | 'lastMessage' | 'recentMessages'> | undefined): string {
  return sessionTitle(session, m().environment.common.untitled)
}
