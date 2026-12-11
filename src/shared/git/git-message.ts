/**
 * Git's Grund für ein Scheitern, lesbar unter dem Schritt oder in der Rückfrage
 * (worktree-management/17): die erste Zeile von stderr, ohne Steuerzeichen und
 * gekürzt. Nur zum Zeigen, nie zum Entscheiden: Was geschieht, sagt der Exit-Code
 * (ADR 0016). Reine Funktion; Fälle in `fixtures/git/git-message.json`.
 */
import { stripVTControlCharacters } from '../terminal/vt-control'

/** So viele Zeichen zeigt die Oberfläche höchstens; der Rest endet in „…“. */
export const MAX_GIT_MESSAGE_CHARS = 300

/** Ohne Steuerzeichen (unter U+0020 und U+007F); Tabulator und Co. tragen nichts zur Zeile bei. */
function withoutControl(text: string): string {
  return [...text].filter((char) => char >= ' ' && char !== '\u007f').join('')
}

/** Die erste nicht leere Zeile von stderr; ohne stderr oder nur Leerraum nichts. */
export function gitMessageOf(run: { stderr: string } | { reason: string }): string | undefined {
  if (!('stderr' in run)) return undefined
  const line = stripVTControlCharacters(run.stderr)
    .split(/\r?\n|\r/)
    .map((text) => withoutControl(text).trim())
    .find((text) => text !== '')
  if (line === undefined) return undefined
  return line.length > MAX_GIT_MESSAGE_CHARS ? `${line.slice(0, MAX_GIT_MESSAGE_CHARS - 1)}…` : line
}
