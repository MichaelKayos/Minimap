/** Die Eingabezeile eines erfundenen Anbieters, für die Tests des Lesers und des Tippens (sessions/94). */
import type { PromptPattern } from '@src/shared/rename/prompt-patterns'
import type { TerminalScreen } from '@src/shared/terminal'

/** Ein erfundener Anbieter, anders als Claude Code in jedem Feld; er steht nur in diesen Daten. */
const own: PromptPattern = {
  marker: '>>',
  emptyColumn: 3,
  above: /^={5,}$/,
  below: /^~{5,}$/,
  commandStarts: [':'],
  listedAs: 'terminal'
}
export const patterns = { eigen: own }

/** Sein Bildschirm mit `input` in der Eingabe. */
export const screenWith = (input: string): TerminalScreen => ({
  rows: ['Ausgabe', '=======', `>> ${input}`.trimEnd(), '~~~~~~~'].map((text) => ({ text, solid: text })),
  cursorRow: 2,
  cursorColumn: 3 + input.length
})
