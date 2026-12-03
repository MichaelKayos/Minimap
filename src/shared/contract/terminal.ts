/** Vertrag für den Bereich Terminal. */
import * as v from 'valibot'
import type {
  TerminalData,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest,
  TerminalSize
} from '../terminal'
import { event, message, request, type } from './define'
import { requestId, sessionId } from './values'

const count = v.pipe(v.number(), v.integer(), v.minValue(1))
const size: v.GenericSchema<TerminalSize> = v.object({ cols: count, rows: count })
const index = v.pipe(v.number(), v.integer(), v.minValue(0))
const screen: v.GenericSchema<TerminalScreen> = v.object({
  rows: v.array(v.object({ text: v.string(), solid: v.string() })),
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
  write: message('terminal.write', { in: v.object({ sessionId, data: v.string() }) }),
  resize: message('terminal.resize', { in: v.object({ sessionId, size }) }),
  exit: event('terminal.exit', type<TerminalExit>()),
  /** Der Hauptprozess will wissen, was ein Terminal zeigt. */
  readScreen: event('terminal.read-screen', type<TerminalScreenRequest>()),
  /** Die Antwort darauf. */
  sendScreen: message('terminal.send-screen', { in: v.object({ requestId, screen }) })
}

/**
 * Die Ausgabe eines Terminals. Nicht unter `terminal`: Das Preload-Skript ordnet
 * sie der Session zu, bevor sie in die Oberfläche geht.
 */
export const terminalData = event('terminal.data', type<TerminalData>())
