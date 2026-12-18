import type { TerminalId } from '../../../shared/brands'
import { outputAcks } from '../../../shared/terminal/output-flow'
import { api } from '../app/api'
import { useDomEvent } from './use-dom-event'

/**
 * Die Quittung der Ausgabe eines Terminals (Flusskontrolle, `output-flow.ts`),
 * seit terminal/78 für jede Art: Was xterm gezeichnet hat, bestätigt das Fenster
 * dem Hauptprozess mit `terminal.ack`, sonst hält dessen PTY nach `highChars`
 * an. Im verborgenen Fenster schon beim Empfang: Ein Build im minimierten
 * Fenster läuft so schnell wie im sichtbaren. Seit app-rahmen/79 laufen die
 * App-Fenster ohne Bremse im Hintergrund und bleiben für `visibilityState`
 * sichtbar; xterm verarbeitet dort weiter, und es bestätigt der Rückruf. Seit terminal/79 nutzt der Kern
 * `useTerminalView` dies für alle Arten.
 *
 * Das Ergebnis meldet ein angekommenes Stück; sein Rückruf gehört an
 * `terminal.write`. Vor `terminal.opened` (ohne Kennung) bestätigt es nichts.
 */
export function useOutputAcks(
  terminalId: () => TerminalId | undefined,
  connection: string
): (chars: number) => () => void {
  const acks = outputAcks((chars) => {
    const id = terminalId()
    if (id) api.terminal.ack({ terminalId: id, chars, connection })
  })
  useDomEvent('document', 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') acks.hidden()
  })
  return (chars) => acks.received(chars, document.visibilityState !== 'hidden')
}
