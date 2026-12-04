/** Die Wörter für Status, Subagent-Status und Herkunft. Die Farben stehen in `status.css`. */
import type { Origin, Session, SessionStatus, SubagentStatus } from '../../shared/session'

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

/** Das Wort für den Status, oder „–“, wenn er fehlt. */
export function statusWord(status: SessionStatus | undefined): string {
  return status ? statusLabels[status] : '–'
}

const originLabels: Record<Origin, string> = {
  app: 'App',
  vscode: 'VS Code',
  cli: 'CLI'
}

type SessionOrigin = Pick<Session, 'origin' | 'location'>
type OriginIcon = 'app' | 'code' | 'terminal' | 'layers'

const originIcons: Record<Origin, OriginIcon> = { app: 'app', vscode: 'code', cli: 'terminal' }

const originExplanations: Record<Origin, string> = {
  app: 'in der Claude-Desktop-App gestartet',
  vscode: 'in der VS-Code-Erweiterung gestartet',
  cli: 'im Terminal gestartet'
}

/** Das Symbol (nach `AppIcon`) zur Angabe. Ohne Herkunft das für den Hintergrund. */
export function originIcon({ origin, location }: SessionOrigin): OriginIcon | undefined {
  if (origin) return originIcons[origin]
  return location === 'background' ? 'layers' : undefined
}

/**
 * Woher die Session kommt, bei Hintergrund-Sessions mit dem Zusatz „Hintergrund“.
 * „–“, wenn sich nichts sagen lässt, wie zuvor beim Ort. Alle Stellen der
 * Oberfläche nehmen diesen Text.
 */
export function originWord({ origin, location }: SessionOrigin): string {
  const word = [origin && originLabels[origin], location === 'background' && 'Hintergrund']
    .filter(Boolean)
    .join(' · ')
  return word || '–'
}

/** Der Tooltip zur Angabe. */
export function originTitle({ origin, location }: SessionOrigin): string {
  const background = location === 'background' ? 'Läuft im Hintergrund.' : undefined
  const from = origin && `Herkunft: ${originExplanations[origin]}.`
  return [from, background].filter(Boolean).join(' ') || 'Herkunft unbekannt.'
}
