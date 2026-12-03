/** Die Wörter für Status, Subagent-Status und Ort. Die Farben stehen in `status.css`. */
import type { SessionLocation, SessionStatus, SubagentStatus } from '../../shared/session'
import type { StartPhase, StopPhase } from '../../shared/session-progress'

export const startPhaseLabel: Record<StartPhase, string> = {
  preparing: 'Startordner und Optionen werden geprüft …',
  launching: 'Claude Code startet die Session im Hintergrund …',
  discovering: 'Die Session läuft. Minimap wartet auf ihren Eintrag in der Session-Liste …'
}

export const stopPhaseLabel: Record<StopPhase, string> = {
  checking: 'Minimap prüft, ob die Session noch läuft …',
  confirming: 'Wartet auf Bestätigung …',
  disconnecting: 'Die Terminalverbindung wird getrennt …',
  verifying: 'Minimap prüft den Status nach dem Trennen …',
  stopping: 'Claude Code beendet die Session …'
}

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
