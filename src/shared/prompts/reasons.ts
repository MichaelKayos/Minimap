/**
 * Warum ein Prompt nicht gebaut wird (cli-aufrufe/14, ADR 0046): eine geschlossene Menge, als `Refused<PromptReason>`
 * (`shared/file-problem.ts`), nie als Ausnahme oder freier Text.
 * - `empty`: kein Text, auch nur Leerraum.
 * - `too-large`: über der Grenze des Wegs, der nicht kürzt; oder der ganze Auftrag zu groß.
 * - `control-character`: Steuerzeichen oder NUL; für die PTY auch `!` oder `/` am Anfang (Befehle der CLI).
 * - `unsupported-part`: ein Teil, den der Weg nicht nimmt, oder eine Eingabe in anderer Form.
 * - `invalid-reference`: ein Verweis oder Skill ohne gültigen Pfad, Ausschnitt, Inhalt oder ohne Anweisung.
 * - `invalid-image`: ein Bild, dessen Bytes nicht zu seiner Art passen.
 * - `placeholder-missing`, `placeholder-unknown`, `locked-part`: ein überschriebener Prompttext (cli-aufrufe/15).
 */
export const PROMPT_REASONS = [
  'empty',
  'too-large',
  'control-character',
  'unsupported-part',
  'invalid-reference',
  'invalid-image',
  'placeholder-missing',
  'placeholder-unknown',
  'locked-part'
] as const

export type PromptReason = (typeof PROMPT_REASONS)[number]
