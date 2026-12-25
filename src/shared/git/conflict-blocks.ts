import * as v from 'valibot'
import { isSafeRepoPath } from './repo-path'
import { MAX_PATCH_BYTES } from './diff-lines'

const text = v.pipe(
  v.string(),
  v.maxLength(MAX_PATCH_BYTES),
  v.check((value) => !value.includes('\0'))
)
export const conflictResolution = v.object({
  path: v.pipe(
    v.string(),
    v.check(isSafeRepoPath),
    v.check((value) => !value.split('/').some((part) => /^\.git[. ]*$/i.test(part)))
  ),
  before: text,
  after: text,
  index: v.pipe(v.string(), v.nonEmpty(), v.maxLength(65536))
})
export type ConflictResolution = v.InferOutput<typeof conflictResolution>
export type Choice = 'ours' | 'theirs' | 'both' | 'base'
export interface ConflictBlock {
  start: number
  end: number
  ours: string[]
  theirs: string[]
  base?: string[]
  left: string
  right: string
}
const marker = /^(<{7,}|\|{7,}|={7,}|>{7,})(?: (.*))?$/
function finishBlock(ancestor: number, divider: number, end: number, found: RegExpExecArray) {
  return divider < 0 ? undefined : { ancestor, divider, end, right: found[2] ?? '' }
}
function takeBlock(lines: string[], at: number, first: RegExpExecArray) {
  const width = first[1]!.length
  let ancestor = -1
  let divider = -1
  for (let i = at + 1; i < lines.length; i++) {
    const found = marker.exec(lines[i]!)
    if (!found) continue
    if (found[1]!.length !== width) return
    const kind = found[1]!.charAt(0)
    if (kind === '>') return finishBlock(ancestor, divider, i, found)
    switch (kind) {
      case '|':
        if (Math.max(ancestor, divider) >= 0) return
        ancestor = i
        break
      case '=':
        if (divider >= 0) return
        divider = i
        break
      default:
        return
    }
  }
}
/** Nur vollständige, nicht verschachtelte Blöcke. Der optionale Mittelteil kommt aus diff3 oder zdiff3. */
export function conflictBlocks(text: string): ConflictBlock[] | undefined {
  const lines = text.split('\n')
  const blocks: ConflictBlock[] = []
  for (let i = 0; i < lines.length; i++) {
    const first = marker.exec(lines[i]!)
    if (!first) continue
    if (!first[1]!.startsWith('<')) return
    const part = takeBlock(lines, i, first)
    if (!part) return
    const { ancestor, divider, end, right } = part
    blocks.push({
      start: i,
      end,
      left: first[2] ?? '',
      right,
      ours: lines.slice(i + 1, ancestor < 0 ? divider : ancestor),
      theirs: lines.slice(divider + 1, end),
      ...(ancestor >= 0 && { base: lines.slice(ancestor + 1, divider) })
    })
    i = end
  }
  return blocks
}
export function resolveBlocks(text: string, blocks: ConflictBlock[], choices: ReadonlyMap<number, Choice>) {
  const lines = text.split('\n')
  const out: string[] = []
  let pos = 0
  for (const block of blocks) {
    const choice = choices.get(block.start)
    if (!choice) continue
    for (let i = pos; i < block.start; i++) out.push(lines[i]!)
    const values = choice === 'both' ? [block.ours, block.theirs] : [block[choice]]
    for (const line of values.flat()) if (line !== undefined) out.push(line)
    pos = block.end + 1
  }
  return [...out, ...lines.slice(pos)].join('\n')
}
