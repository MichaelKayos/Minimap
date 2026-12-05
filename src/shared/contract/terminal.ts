/** Vertrag für den Bereich Terminal. */
import * as v from 'valibot'
import type {
  TerminalData,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest
} from '../terminal'
import { event, message, request, type } from './define'
import { index, MAX_CELLS, requestId, sessionId, size, terminalText } from './values'

/** Eine Zeile des Bildschirms: höchstens so viele Zeichen, wie Zellen darin Platz haben, mit Luft für breite Zeichen. */
const screenText = v.pipe(v.string(), v.maxLength(MAX_CELLS * 4))
const screen: v.GenericSchema<TerminalScreen> = v.object({
  rows: v.pipe(v.array(v.object({ text: screenText, solid: screenText })), v.maxLength(MAX_CELLS)),
  cursorRow: index,
  cursorColumn: index
})

export const terminal = {
  /**
   * Ist die Session in einem anderen Fenster offen, kommt dieses nach vorn und
   * zeigt sie. Dann ist das Ergebnis `true`.
   */
  showElsewhere: request('terminal.show-elsewhere', { in: sessionId, out: type<boolean>() }),
  /** Dieses Fenster soll die offene Session zeigen. */
  show: event('terminal.show', type<string>()),
  /**
   * Hängt die App an die Session an. Die Ausgabe kommt über `terminalData`,
   * darum vorher dort anmelden. `false` heißt: Ein anderes Fenster hat sie
   * schon offen.
   */
  attach: request('terminal.attach', { in: v.object({ sessionId, size }), out: type<boolean>() }),
  write: message('terminal.write', { in: v.object({ sessionId, data: terminalText }) }),
  resize: message('terminal.resize', { in: v.object({ sessionId, size }) }),
  /** Jedes Ende eines Terminals dieses Fensters. Je Session: `onSessionExit`. */
  exit: event('terminal.exit', type<TerminalExit>()),
  /** Die Antwort auf `terminalReadScreen`. */
  sendScreen: message('terminal.send-screen', { in: v.object({ requestId, screen }) })
}

// Nicht unter `terminal`: Das Preload-Skript ordnet diese Ereignisse der
// Session zu, bevor sie in die Oberfläche gehen.

/** Die Ausgabe eines Terminals. */
export const terminalData = event('terminal.data', type<TerminalData>())

/** Der Hauptprozess will wissen, was ein Terminal zeigt. */
export const terminalReadScreen = event('terminal.read-screen', type<TerminalScreenRequest>())
