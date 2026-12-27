/**
 * Text des Nutzers im Skill. Namen, Titel und Bedingungen sind Daten in einer Zeile; Prompts und
 * Inhalte bleiben, wie sie geschrieben sind, stehen aber in einem Zitat und können es nicht verlassen.
 *
 * Gegen Einschübe gilt für jeden Text des Nutzers:
 * - Ein Ausrufezeichen vor Text in Backticks führt Claude Code vor dem Senden als Befehl aus, ebenso ein Codeblock, der mit
 *   drei Backticks und einem Ausrufezeichen beginnt. Darum steht zwischen `!` und einem Backtick (und zwischen einem Zaun aus drei
 *   oder mehr Backticks oder Tilden und `!`) immer ein Leerzeichen. Sichtbar, kein unsichtbares
 *   Zeichen, damit ein Befehl beim Abschreiben nicht still bricht.
 * - Kein Text des Nutzers beginnt eine Zeile: Blöcke stehen nach `> `, Zeilen werden zu Leerzeichen.
 *   So entsteht weder eine Linie `---` noch eine Überschrift, eine Liste oder ein Zaun auf oberster Ebene.
 * - Steuerzeichen außer Tabulator und Zeilenumbruch fallen weg.
 */
/** Steuerzeichen außer Tabulator und Zeilenumbruch. */
function control(char: string): boolean {
  const unit = char.charCodeAt(0)
  return (unit < 32 && unit !== 9 && unit !== 10) || unit === 127
}

function neutralise(text: string): string {
  return text.replace(/!(?=`)/g, '! ').replace(/(`{3,}|~{3,})!/g, '$1 !')
}

function clean(text: string): string {
  return Array.from(text.replace(/\r\n?/g, '\n'))
    .filter((char) => !control(char))
    .join('')
}

function oneLine(text: string): string {
  return clean(text).replace(/\s+/g, ' ').trim()
}

/** Ein Name oder Titel als Daten in einer Zeile: Markdown-Zeichen mit Backslash, kein Link, kein HTML. */
export function inline(text: string): string {
  return neutralise(oneLine(text).replace(/[\\`*_[\]<>!|~&#]/g, (char) => '\\' + char))
}

function longestRun(text: string, char: string): number {
  let longest = 0
  for (const run of text.match(new RegExp('\\' + char + '+', 'g')) ?? []) longest = Math.max(longest, run.length)
  return longest
}

/** Ein Bezeichner, Pfad oder Wert als Code in einer Zeile, mit einem Zaun länger als jede Folge darin. */
export function code(text: string): string {
  const content = neutralise(oneLine(text))
  const fence = '`'.repeat(longestRun(content, '`') + 1)
  const pad = /^[`!\s]|[`!\s]$/.test(content) ? ' ' : ''
  return fence + pad + content + pad + fence
}

function quoted(lines: string[]): string {
  return lines.map((line) => (line ? '> ' + line : '>')).join('\n')
}

/** Ein Prompt oder eine Nachricht, wie geschrieben, als Zitat. */
export function quote(text: string): string {
  return quoted(neutralise(clean(text).replace(/\n+$/, '')).split('\n'))
}

/** Ein Inhalt, der genau so gilt (Befehl, Datei), als Codeblock im Zitat. */
export function exact(text: string): string {
  const content = neutralise(clean(text).replace(/\n+$/, ''))
  const fence = '`'.repeat(Math.max(3, longestRun(content, '`') + 1))
  return quoted([fence, ...content.split('\n'), fence])
}

/** Für `description`: eine Zeile, ohne spitze Klammern (keine XML-Tags), höchstens `max` Zeichen. */
export function plain(text: string, max: number): string {
  const line = neutralise(oneLine(text).replace(/</g, '‹').replace(/>/g, '›'))
  const chars = Array.from(line)
  return chars.length <= max
    ? line
    : chars
        .slice(0, max - 1)
        .join('')
        .trimEnd() + '…'
}
