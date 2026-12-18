// Nur ein einzelner Textpatch mit vollständigen Positionsangaben kann als
// Nachweis dienen. Kontext und unveränderte Zwischenräume zählen ebenfalls.
const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?\r?$/
const noEnding = '\\ No newline at end of file'

function lines(text: string | null) {
  if (!text) return []
  const parts = text.split('\n')
  const tail = parts.pop()!
  const result = parts.map((line) => line + '\n')
  if (tail) result.push(tail)
  return result
}

function range(position: string | undefined, count: string | undefined, length: number) {
  const size = Number(count ?? '1')
  const start = Number(position) - (size ? 1 : 0)
  const end = start + size
  if (start < 0 || !Number.isSafeInteger(end) || end > length) return
  return { start, end }
}

function patchBody(diff: string, created: boolean, deleted: boolean) {
  const rows = diff.split('\n')
  if (rows.at(-1) === '') rows.pop()
  if (rows[0]?.startsWith('@@ ')) return rows
  let index = 0
  if (rows[index]?.startsWith('diff --git ')) index++
  if (created && rows[index] === 'new file mode 100644') index++
  if (deleted && rows[index] === 'deleted file mode 100644') index++
  if (/^index [0-9a-f]+\.\.[0-9a-f]+(?: 100644)?$/.test(rows[index] ?? '')) index++
  const old = rows[index++]
  const next = rows[index++]
  if (!old?.startsWith('--- ') || !next?.startsWith('+++ ')) return []
  if ((old === '--- /dev/null') !== created || (next === '+++ /dev/null') !== deleted) return []
  return rows.slice(index)
}

function consume(source: string[], target: string[], rows: string[]) {
  let a = 0,
    b = 0,
    cursor = 0
  function equalUntil(end: number) {
    if (end < a) return false
    while (a < end) if (source[a++] !== target[b++]) return false
    return true
  }
  function line(row: string) {
    const prefix = row[0]
    if (prefix !== '+' && prefix !== '-' && prefix !== ' ') return false
    const bare = rows[cursor] === noEnding
    if (bare) cursor++
    const value = row.slice(1) + (bare ? '' : '\n')
    if (prefix !== '+' && source[a++] !== value) return false
    if (prefix !== '-' && target[b++] !== value) return false
    return true
  }
  function hunk(row: string) {
    const match = header.exec(row)
    if (!match) return false
    const left = range(match[1], match[2], source.length)
    const right = range(match[3], match[4], target.length)
    if (!left || !right || !equalUntil(left.start) || b !== right.start) return false
    let changed = false
    while (a < left.end || b < right.end) {
      const current = rows[cursor++]
      if (!current || !line(current)) return false
      if (current[0] !== ' ') changed = true
    }
    return changed && a === left.end && b === right.end
  }
  while (cursor < rows.length) if (!hunk(rows[cursor++]!)) return false
  return equalUntil(source.length) && b === target.length
}

export function matchesPatch(before: string | null, after: string | null, diff: string): boolean {
  if (before === after || diff.includes('\0')) return false
  const rows = patchBody(diff, before === null, after === null)
  return rows.length > 0 && consume(lines(before), lines(after), rows)
}
