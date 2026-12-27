/**
 * Die Terminal-Kennung (terminal/77, ADR 0026 Q37), vergeben nur hier im Kern:
 * aus der Nummer der PTY, die der Lebenszyklus vergibt (`nextId` in
 * `shared/terminal/terminal-lifecycle-state.ts`). Ein Terminal behält seine PTY,
 * solange es lebt, auch über das Neuladen des Fensters; also auch seine Kennung.
 * Die Oberfläche rechnet nichts daraus, sie bekommt sie mit `terminal.opened`.
 */
import * as v from 'valibot'
import { terminalIdSchema, type TerminalId } from '../../shared/brands'

const PREFIX = 't'
const OWN = /^t[1-9]\d{0,14}$/

/** Die Kennung des Terminals mit der PTY `pty`. */
export function terminalIdOf(pty: number): TerminalId {
  return v.parse(terminalIdSchema, `${PREFIX}${pty}`)
}

/** Die PTY zur Kennung; `undefined`, wenn sie keine vom Kern ist. */
export function ptyOfTerminal(terminalId: TerminalId): number | undefined {
  return OWN.test(terminalId) ? Number(terminalId.slice(PREFIX.length)) : undefined
}
