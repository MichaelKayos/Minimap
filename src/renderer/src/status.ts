/**
 * Die Wörter für Status, Subagent-Status und Ort, in der Sprache der App. Die
 * Farben stehen in `status.css`. Funktionen statt Tabellen: Sie folgen einem
 * Wechsel der Sprache.
 */
import type { SessionLocation, SessionStatus, SubagentStatus } from '../../shared/session'
import type { StopPhase } from '../../shared/session-progress'
import { m } from './i18n'

export function stopPhaseLabel(phase: StopPhase): string {
  return m().status.stopPhase[phase]
}

export function subagentLabel(status: SubagentStatus): string {
  return m().status.subagent[status]
}

/** Die Klasse, die einem Element die Statusfarbe gibt. */
export function statusClass(status: SessionStatus | undefined): string | undefined {
  return status && `status-${status}`
}

/** Das Wort für den Status, oder „–“, wenn er fehlt. */
export function statusWord(status: SessionStatus | undefined): string {
  return status ? m().status.session[status] : '–'
}

/** Das Wort für den Ort, oder „–“, wenn er fehlt. */
export function locationWord(location: SessionLocation | undefined): string {
  return location ? m().status.location[location] : '–'
}
