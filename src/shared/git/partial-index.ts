import * as v from 'valibot'
import { isSafeRepoPath } from './repo-path'

const lineNumber = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(131072))
export const indexSelection = v.object({
  path: v.pipe(v.string(), v.check(isSafeRepoPath)),
  staged: v.boolean(),
  source: v.pipe(v.string(), v.maxLength(131072)),
  hunk: lineNumber,
  lines: v.pipe(v.array(lineNumber), v.minLength(1), v.maxLength(4096))
})
export type IndexSelection = v.InferOutput<typeof indexSelection>
interface SelectableHunk {
  header: string
  lines: string[]
}

/** Nur ein vollständiger Textdiff einer bestehenden Datei mit unverändertem Modus. */
export function selectableHunks(source: string, path: string): SelectableHunk[] {
  if (!isSafeRepoPath(path) || source.length > 131072 || !source.endsWith('\n') || /[\0\uFFFD]/.test(source)) return []
  const [first, index, from, to, ...body] = source.slice(0, -1).split('\n')
  if (
    first !== 'diff --git a/' + path + ' b/' + path ||
    !/^index [a-f0-9]+\.\.[a-f0-9]+ 100(644|755)$/.test(index ?? '')
  )
    return []
  if (from?.replace(/\t$/, '') !== '--- a/' + path || to?.replace(/\t$/, '') !== '+++ b/' + path) return []
  const hunks: SelectableHunk[] = []
  for (const line of body) {
    if (/^@@ -\d+(,\d+)? \+\d+(,\d+)? @@/.test(line)) hunks.push({ header: line, lines: [] })
    else if (hunks.length && /^[ +-]/.test(line)) hunks.at(-1)!.lines.push(line)
    else return []
  }
  return hunks
}
export function lineIds(hunk: SelectableHunk) {
  return hunk.lines.flatMap((line, i) => (line.startsWith(' ') ? [] : [i]))
}
/** Nicht gewählte Löschungen bleiben Kontext, nicht gewählte Zusätze entfallen. Rückwärts gilt das Gegenteil. */
export function selectedPatch(selection: IndexSelection) {
  const { path, source, hunk, lines, staged } = selection
  const part = selectableHunks(source, path)[hunk]
  if (!part) return
  const changed = new Set(lineIds(part))
  if (!lines.length || !lines.every((id) => changed.has(id))) return
  const selected = new Set(lines)
  const keep = staged ? '+' : '-'
  const body = part.lines.flatMap((line, i) => {
    if (selected.has(i) || line.startsWith(' ')) return [line]
    return line.startsWith(keep) ? [' ' + line.slice(1)] : []
  })
  return [source.split('\n', 4)[0], ...source.split('\n', 4).slice(2), part.header, ...body, ''].join('\n')
}
