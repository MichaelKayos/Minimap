/**
 * Wie viele Shells gerade ein Programm laufen lassen (terminal/44): gelesen erst,
 * wenn eine Rückfrage ansteht, je Shell höchstens `SHELL_PROGRAMS_LIMIT_MS` lang.
 * Was bis dahin nicht feststeht, zählt als laufend (terminal/49).
 */
import type { WindowConnection } from '../ports/connection'
import type { Terminals } from '../terminal'

/** So lange darf das Lesen der Prozesse unter einer Shell die Rückfrage aufhalten. */
export const SHELL_PROGRAMS_LIMIT_MS = 1_500

/** Ohne `owner` die Shells aller Fenster (Beenden der App), sonst nur die dieses Fensters. */
export async function runningShells(
  terminals: Pick<Terminals, 'shellPrograms'>,
  owner?: WindowConnection
): Promise<number> {
  const programs = await terminals.shellPrograms({ ...(owner ? { owner } : {}), limitMs: SHELL_PROGRAMS_LIMIT_MS })
  return programs.filter(({ program }) => program.running).length
}
