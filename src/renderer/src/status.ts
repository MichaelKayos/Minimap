/** Die Wörter für Status, Subagent-Status und Ort. Die Farben stehen in `status.css`. */
import type { SessionLocation, SessionStatus, SubagentStatus } from '../../shared/session'

export const statusLabels: Record<SessionStatus, string> = {
  'needs-you': 'braucht dich',
  free: 'frei',
  running: 'läuft',
  ended: 'beendet'
}

export const subagentLabels: Record<SubagentStatus, string> = {
  running: 'läuft',
  finished: 'fertig',
  unknown: 'unbekannt'
}

/** Die Klasse, die einem Element die Statusfarbe gibt. */
export function statusClass(status: SessionStatus | undefined): string | undefined {
  return status && `status-${status}`
}

export const locationLabels: Record<SessionLocation, string> = {
  app: 'App',
  terminal: 'Terminal',
  background: 'Hintergrund',
  nowhere: 'nirgends'
}

/** Das Wort für den Status, oder „–“, wenn er fehlt. */
export function statusWord(status: SessionStatus | undefined): string {
  return status ? statusLabels[status] : '–'
}

/** Das Wort für den Ort, oder „–“, wenn er fehlt. */
export function locationWord(location: SessionLocation | undefined): string {
  return location ? locationLabels[location] : '–'
}
