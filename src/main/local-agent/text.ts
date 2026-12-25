/**
 * Die reinen Teile der eigenen Werkzeuge (ollama-integration/05, G14): Zeilen mit Nummern ausschneiden, `old`
 * genau einmal ersetzen, den Diff für die Freigabe knapp halten. Ohne Dateisystem.
 */
import { comparedLines } from '../../shared/sessions/native-review'
import { OWN_TOOL_LIMITS } from '../../shared/local-agent/tools'
import type { Refused } from '../../shared/file-problem'
import { catalogueTexts, fillPlaceholders, type PromptTextOf } from '../../shared/prompts/text-of'
import type { LineRange } from '../ports/environment-files'

const splitLines = (text: string): string[] => {
  const lines = text.split(/\r?\n/)
  // Ein Zeilenende am Schluss ist keine weitere Zeile.
  if (lines.length > 1 && lines.at(-1) === '') lines.pop()
  return lines
}

/** Die ersten Zeilen, die zusammen in `most` Zeichen passen, mindestens eine; ohne Grenze alle. */
export function fitting(lines: readonly string[], most = Infinity): string[] {
  let used = 0
  const end = lines.findIndex((line, index) => (used += line.length + 1) > most && index > 0)
  return lines.slice(0, end === -1 ? lines.length : end)
}

const clipped = (line: string): string =>
  line.length > OWN_TOOL_LIMITS.lineLength ? `${line.slice(0, OWN_TOOL_LIMITS.lineLength)}…` : line

/**
 * Die Zeilen eines Ausschnitts ab `offset` (ab 1), jede mit ihrer Nummer und einem Tab davor. Bleibt etwas übrig,
 * sagt eine letzte Zeile, wie es weitergeht, mit der Zahl aller Zeilen, wenn sie bekannt ist. Eine leere Datei
 * ergibt einen Hinweis statt nichts. `most`: so viele Zeichen höchstens. Die Hinweise kommen aus dem Katalog (`ollama.result.*`) in der Sprache `text`.
 */
export function numberedLines(
  range: LineRange,
  offset = 1,
  text: PromptTextOf = catalogueTexts('en'),
  most?: number
): string | Refused<'offset-out-of-range'> {
  if (range.total === 0) return offset === 1 ? text('ollama.result.empty-file') : { reason: 'offset-out-of-range' }
  if (range.lines.length === 0) return { reason: 'offset-out-of-range' }
  const body = fitting(
    range.lines.map((line, index) => `${offset + index}\t${clipped(line)}`),
    most
  )
  const last = offset - 1 + body.length
  if (range.more || body.length < range.lines.length) {
    const values = { from: String(offset), to: String(last), next: String(last + 1) }
    body.push(
      range.total === undefined
        ? fillPlaceholders(text('ollama.result.lines-more'), values)
        : fillPlaceholders(text('ollama.result.lines-of'), { ...values, total: String(range.total) })
    )
  }
  return body.join('\n')
}

/** Wie oft `part` in `text` vorkommt, auch überlappend; zählt nur bis 2. */
function occurrences(text: string, part: string): number {
  const first = text.indexOf(part)
  if (first === -1) return 0
  return text.indexOf(part, first + 1) === -1 ? 1 : 2
}

/**
 * `text` mit dem einen Vorkommen von `old` durch `replacement` ersetzt. Hat die Datei Windows-Zeilenenden und
 * `old` nicht, gilt `old` mit ihren Zeilenenden (und `replacement` ebenso).
 */
export function replaceOnce(
  text: string,
  old: string,
  replacement: string
): string | Refused<'old-not-found' | 'old-ambiguous' | 'no-change'> {
  if (old === replacement) return { reason: 'no-change' }
  let found = occurrences(text, old)
  if (found === 0 && text.includes('\r\n') && !old.includes('\r\n') && old.includes('\n')) {
    old = old.replace(/\n/g, '\r\n')
    replacement = replacement.replace(/\r?\n/g, '\r\n')
    found = occurrences(text, old)
  }
  if (found === 0) return { reason: 'old-not-found' }
  if (found > 1) return { reason: 'old-ambiguous' }
  const at = text.indexOf(old)
  return text.slice(0, at) + replacement + text.slice(at + old.length)
}

/**
 * Der Diff für die Freigabe: ein Block im Stil von `diff -u`, mit Kopf `@@ -a,b +c,d @@` und höchstens
 * `OWN_TOOL_LIMITS.diffContext` gleichen Zeilen davor und danach. `before` `undefined`: eine neue Datei.
 */
export function approvalDiff(entry: string, before: string | undefined, after: string): string {
  const header = [`--- ${before === undefined ? '/dev/null' : `a/${entry}`}`, `+++ b/${entry}`]
  if (before === undefined) {
    const lines = after === '' ? [] : splitLines(after)
    return [...header, `@@ -0,0 +1,${lines.length} @@`, ...lines.map((line) => `+${line}`)].join('\n')
  }
  const all = comparedLines(before.replace(/\r\n/g, '\n'), after.replace(/\r\n/g, '\n')).split('\n')
  // Enden beide mit einem Zeilenende, ist das letzte leere Stück keine Zeile.
  if (all.at(-1) === ' ' && before.endsWith('\n') && after.endsWith('\n')) all.pop()
  const firstChange = all.findIndex((line) => !line.startsWith(' '))
  if (firstChange === -1) return header.join('\n')
  const lastChange = all.findLastIndex((line) => !line.startsWith(' '))
  const start = Math.max(0, firstChange - OWN_TOOL_LIMITS.diffContext)
  const end = Math.min(all.length, lastChange + 1 + OWN_TOOL_LIMITS.diffContext)
  const shown = all.slice(start, end)
  const left = shown.filter((line) => !line.startsWith('+')).length
  const right = shown.filter((line) => !line.startsWith('-')).length
  return [...header, `@@ -${start + 1},${left} +${start + 1},${right} @@`, ...shown].join('\n')
}
