/**
 * Ein Zeilen-Diff zweier kurzer Texte als `DiffView` (mcp-server/08: der Diff vor dem Schreiben einer Projektdatei).
 * Gleicher Anfang und gleiches Ende fallen zuerst ab; nur die Mitte geht durch die längste gemeinsame Folge. Bei
 * gleicher Länge steht die alte Zeile über der neuen, wie bei `git diff`. Zeilenenden (`\n`, `\r\n`) zählen nicht.
 */
import type { DiffView } from '../git/diff-lines'

type Line = DiffView['hunks'][number]['lines'][number]

/** Über so viele Zeilen je Seite in der Mitte rechnet der Diff keine gemeinsame Folge mehr: erst alt, dann neu. */
const MAX_MIDDLE_LINES = 2_000

const split = (text: string): string[] => (text === '' ? [] : text.replace(/\r?\n$/, '').split(/\r?\n/))

/** Erst alle alten, dann alle neuen Zeilen; für eine Mitte, die zu lang zum Vergleichen ist. */
const replaced = (before: string[], after: string[], start: number): Line[] => [
  ...before.map((text, at): Line => ({ kind: 'removed', old: start + at + 1, new: null, text })),
  ...after.map((text, at): Line => ({ kind: 'added', old: null, new: start + at + 1, text }))
]

/** Je Zelle `(i, j)` die Länge der längsten gemeinsamen Folge von `before[i..]` und `after[j..]`. */
function lcsTable(before: string[], after: string[]): (i: number, j: number) => number {
  const width = after.length + 1
  const table = new Uint16Array((before.length + 1) * width)
  const at = (i: number, j: number): number => table[i * width + j]!
  for (let i = before.length - 1; i >= 0; i--)
    for (let j = after.length - 1; j >= 0; j--)
      table[i * width + j] = before[i] === after[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1))
  return at
}

/** Die Mitte über die längste gemeinsame Folge; `start` zählt die gleichen Zeilen davor. */
function middle(before: string[], after: string[], start: number): Line[] {
  if (before.length > MAX_MIDDLE_LINES || after.length > MAX_MIDDLE_LINES) return replaced(before, after, start)
  const lcs = lcsTable(before, after)
  const lines: Line[] = []
  let i = 0
  let j = 0
  const removed = (): boolean => j === after.length || lcs(i + 1, j) >= lcs(i, j + 1)
  while (i < before.length || j < after.length) {
    if (i < before.length && before[i] === after[j]) {
      lines.push({ kind: 'context', old: start + i + 1, new: start + j + 1, text: before[i]! })
      i++
      j++
    } else if (i < before.length && removed()) {
      lines.push({ kind: 'removed', old: start + i + 1, new: null, text: before[i]! })
      i++
    } else {
      lines.push({ kind: 'added', old: null, new: start + j + 1, text: after[j]! })
      j++
    }
  }
  return lines
}

/** Der Diff von `before` nach `after` mit allen Zeilen, ein Abschnitt ohne Kopf; ohne Unterschied keiner. */
export function lineDiff(before: string, after: string): DiffView {
  const old = split(before)
  const next = split(after)
  let head = 0
  while (head < old.length && head < next.length && old[head] === next[head]) head++
  let tail = 0
  while (
    tail < old.length - head &&
    tail < next.length - head &&
    old[old.length - 1 - tail] === next[next.length - 1 - tail]
  )
    tail++
  if (head === old.length && head === next.length) return { binary: false, hunks: [] }
  const context = (from: number, count: number, shift: number): Line[] =>
    old
      .slice(from, from + count)
      .map((text, at) => ({ kind: 'context', old: from + at + 1, new: from + at + 1 + shift, text }))
  const lines = [
    ...context(0, head, 0),
    ...middle(old.slice(head, old.length - tail), next.slice(head, next.length - tail), head),
    ...context(old.length - tail, tail, next.length - old.length)
  ]
  return { binary: false, hunks: [{ header: '', lines }] }
}
