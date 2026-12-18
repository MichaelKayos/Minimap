import type { MarkdownBlock } from './markdown-blocks'

/** Zeilen ab null. end und to liegen jeweils hinter dem geänderten Stück. */
export interface LineChange {
  start: number
  end: number
  from: number
  to: number
}

function uniqueLines(lines: string[]) {
  const positions = new Map<string, number>()
  lines.forEach((value, i) => {
    if (value.trim()) positions.set(value, positions.has(value) ? -1 : i)
  })
  return positions
}

/** Patience-Diff: Anker sind eindeutige Zeilen, die in beiden Texten in gleicher Reihenfolge stehen.
 * Für sehr große Dateien bleibt der Platzbedarf linear. Wiederholungen bleiben im Zweifelsfall zusammen. */
function anchors(before: string[], after: string[]) {
  const left = uniqueLines(before)
  const right = uniqueLines(after)
  interface Pair {
    old: number
    next: number
    parent: Pair | undefined
  }
  const tails: Pair[] = []
  for (const [text, old] of left) {
    const next = right.get(text)
    if (old < 0 || next === undefined || next < 0) continue
    let low = 0
    let high = tails.length
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (tails[middle]!.next < next) low = middle + 1
      else high = middle
    }
    tails[low] = { old, next, parent: tails[low - 1] }
  }
  const points = [{ old: before.length, next: after.length }]
  for (let pair = tails.at(-1); pair; pair = pair.parent) points.push({ old: pair.old, next: pair.next })
  return points.reverse()
}

export function lineChanges(before: string[], after: string[]): LineChange[] {
  const result: LineChange[] = []
  let start = 0
  let from = 0
  for (const { old, next } of anchors(before, after)) {
    let end = old
    let to = next
    while (start < end && from < to && before[start] === after[from]) {
      start++
      from++
    }
    while (start < end && from < to && before[end - 1] === after[to - 1]) {
      end--
      to--
    }
    if (start < end || from < to) result.push({ start, end, from, to })
    start = old + 1
    from = next + 1
  }
  return result
}

/** Je betroffenem Abschnitt eine Marke. Vor der ersten Überschrift dient der erste Block als Ziel. */
export function changedTargets(before: string, after: string, blocks: MarkdownBlock[]): number[] {
  const headings = blocks.filter((block) => block.kind === 'heading')
  const result = new Set<number>()
  let index = 0
  let id = blocks[0]?.id ?? -1
  for (const change of lineChanges(before.split('\n'), after.split('\n'))) {
    const first = change.from + 1
    const last = Math.max(first, change.to)
    while (index < headings.length && headings[index]!.startLine <= first) id = headings[index++]!.id
    result.add(id)
    while (index < headings.length && headings[index]!.startLine <= last) {
      id = headings[index++]!.id
      result.add(id)
    }
  }
  return [...result]
}
