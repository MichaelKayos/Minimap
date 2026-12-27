import type { ChangeHunk } from '../../shared/sessions/native-changes'

function lines(text: string | null) {
  return text ? text.split('\n') : []
}

// Der gemeinsame Rand zählt nicht zum quadratischen Aufwand. Bei großen
// Vergleichen bleibt der gesamte mittlere Block als eine Änderung prüfbar.
export function changeHunks(before: string | null, after: string | null): ChangeHunk[] {
  const a = lines(before),
    b = lines(after)
  // Bei einer neuen oder entfernten Datei ist die letzte LF keine weitere Zeile.
  if (!before && after?.endsWith('\n')) b.pop()
  if (!after && before?.endsWith('\n')) a.pop()
  let start = 0,
    end = a.length,
    to = b.length
  while (start < end && a[start] === b[start]) start++
  while (end > start && to > start && a[end - 1] === b[to - 1]) {
    end--
    to--
  }
  if (start === end && start === to) return []
  const removed = a.slice(start, end),
    added = b.slice(start, to)
  if (!removed.length || !added.length || removed.length * added.length > 500000)
    return [{ start: start + 1, removed, added }]
  return split(removed, added, start)
}

function lengths(a: string[], b: string[]) {
  const width = b.length + 1
  const cells = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const k = i * width + j
      cells[k] = a[i] === b[j] ? 1 + cells[k + width + 1]! : Math.max(cells[k + 1]!, cells[k + width]!)
    }
  }
  return cells
}

function split(a: string[], b: string[], offset: number) {
  const cells = lengths(a, b)
  const result: ChangeHunk[] = []
  let i = 0,
    j = 0,
    current: ChangeHunk | undefined
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      current = undefined
      i++
      j++
      continue
    }
    if (!current) {
      current = { start: offset + i + 1, removed: [], added: [] }
      result.push(current)
    }
    const k = i * (b.length + 1) + j
    if (j === b.length || (i < a.length && cells[k + b.length + 1]! >= cells[k + 1]!)) current.removed.push(a[i++]!)
    else current.added.push(b[j++]!)
  }
  return result
}

// Vorwärts nur den gewählten Block übernehmen, rückwärts alle anderen.
export function selectedText(
  before: string | null,
  after: string | null,
  hunks: ChangeHunk[],
  index: number | undefined,
  reverse: boolean
) {
  if (index === undefined || hunks.length === 1) return reverse ? before : after
  const original = lines(before)
  const output: string[] = []
  let at = 0
  for (const [number, h] of hunks.entries()) {
    if ((index === number) === reverse) continue
    for (const line of original.slice(at, h.start - 1)) output.push(line)
    for (const line of h.added) output.push(line)
    at = h.start - 1 + h.removed.length
  }
  return output.concat(original.slice(at)).join('\n')
}
