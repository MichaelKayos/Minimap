/**
 * Git's Grund für ein Scheitern, lesbar unter dem Schritt oder in der Rückfrage
 * (worktree-management/17): die erste Zeile von stderr, ohne Steuerzeichen und
 * gekürzt. Nur zum Zeigen, nie zum Entscheiden: Was geschieht, sagt der Exit-Code
 * (ADR 0016). Reine Funktion; Fälle in `fixtures/git/git-message.json`.
 */
import { stripVTControlCharacters } from '../terminal/vt-control'

/** So viele Zeichen zeigt die Oberfläche höchstens; der Rest endet in „…“. */
export const MAX_GIT_MESSAGE_CHARS = 300

/* oxlint-disable no-control-regex -- Steuerzeichen aus der Ausgabe von Git */
const CONTROL = /[\u0000-\u001f\u007f]/g
/* oxlint-enable no-control-regex */

/** Die erste nicht leere Zeile von stderr; ohne stderr oder nur Leerraum nichts. */
export function gitMessageOf(run: { stderr: string } | { reason: string }): string | undefined {
  if (!('stderr' in run)) return undefined
  const line = stripVTControlCharacters(run.stderr)
    .split(/\r?\n|\r/)
    .map((text) => text.replace(CONTROL, '').trim())
    .find((text) => text !== '')
  if (line === undefined) return undefined
  return line.length > MAX_GIT_MESSAGE_CHARS ? `${line.slice(0, MAX_GIT_MESSAGE_CHARS - 1)}…` : line
}
