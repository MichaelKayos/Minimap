import { lineChanges, type LineChange } from './markdown-changes'

interface Edit {
  start: number
  end: number
  insert: string[]
}

/** Zwei Einfügungen am selben Ort konkurrieren. Eine Ergänzung direkt vor oder nach
 * einer ersetzten Zeile ist dagegen davon unabhängig. */
function precedes(a: Edit, b: Edit): boolean {
  return a.end < b.start || (a.end === b.start && (a.start !== a.end || b.start !== b.end))
}

function edits(base: string[], source: string): Edit[] {
  const lines = source.split('\n')
  return lineChanges(base, lines).map(({ start, end, from, to }: LineChange) => ({
    start,
    end,
    insert: lines.slice(from, to)
  }))
}

function same(a: Edit, b: Edit): boolean {
  return (
    a.start === b.start &&
    a.end === b.end &&
    a.insert.length === b.insert.length &&
    a.insert.every((line, index) => line === b.insert[index])
  )
}

/** Für Konflikte bleibt der lokale Abschnitt zunächst im editierbaren Ergebnis.
 * Die beiden Originale und die Basis zeigt der Dialog daneben unverändert. */
export function mergeMarkdown(original: string | undefined, mine: string, theirs: string) {
  if (original === undefined) return { text: mine, conflicts: 1 }
  const base = original.split('\n')
  const local = edits(base, mine)
  const combined = [...local]
  let index = 0
  let conflicts = 0
  for (const external of edits(base, theirs)) {
    while (index < local.length && precedes(local[index]!, external)) index++
    const candidate = local[index]
    if (!candidate || precedes(external, candidate)) combined.push(external)
    else if (!same(candidate, external)) conflicts++
  }
  combined.sort((a, b) => a.start - b.start || a.end - b.end)
  const chunks: string[][] = []
  let position = 0
  for (const edit of combined) {
    chunks.push(base.slice(position, edit.start), edit.insert)
    position = edit.end
  }
  chunks.push(base.slice(position))
  return { text: chunks.flat().join('\n'), conflicts }
}
