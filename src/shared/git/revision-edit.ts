import { adminEdit, adminArgs } from './administration'
import * as v from 'valibot'
import { FULL_HASH } from './history'
import { isSafeRefName } from './ref-name'
import { isSafeRepoPath } from './repo-path'

const hash = v.pipe(v.string(), v.regex(FULL_HASH))
const name = v.pipe(v.string(), v.maxLength(1024), v.check(isSafeRefName))
const path = v.pipe(v.string(), v.check(isSafeRepoPath))
export const revisions = ['cherry-pick', 'revert', 'merge', 'rebase', 'soft', 'mixed'] as const
const expected = { head: hash, branch: v.nullable(name) }
export const revisionEdit = v.variant('operation', [
  v.object({ ...expected, operation: v.literal('admin'), change: adminEdit }),
  v.object({ ...expected, operation: v.picklist(['branch', 'tag']), target: hash, name }),
  v.object({ ...expected, operation: v.literal('rename'), name }),
  v.object({
    ...expected,
    operation: v.literal('stash-files'),
    paths: v.pipe(v.array(path), v.minLength(1), v.maxLength(500))
  }),
  v.object({ ...expected, operation: v.picklist(revisions), target: hash }),
  v.object({
    ...expected,
    operation: v.literal('resume'),
    process: v.picklist(['cherry-pick', 'revert', 'rebase', 'merge']),
    step: v.picklist(['abort', 'continue', 'skip'])
  })
])
export type RevisionEdit = v.InferOutput<typeof revisionEdit>

/** Nur feste Unterbefehle. Keine implizite Veröffentlichung oder automatische Sicherung von Änderungen. */
const local = [
  '--no-replace-objects',
  '--no-lazy-fetch',
  '-c',
  'core.editor=true',
  '-c',
  'sequence.editor=true',
  '-c',
  'rebase.updateRefs=false',
  '-c',
  'rebase.autoStash=false',
  '-c',
  'merge.autoStash=false',
  '-c',
  'submodule.recurse=false',
  '-c',
  'protocol.allow=never'
]
function args(edit: RevisionEdit): string[] | undefined {
  if (edit.operation === 'admin') return adminArgs(edit.change)
  if (edit.operation === 'rename') return edit.branch ? ['branch', '-m', '--', edit.branch, edit.name] : undefined
  if (edit.operation === 'stash-files') return ['--literal-pathspecs', 'stash', 'push', '-u', '--', ...edit.paths]
  if (edit.operation === 'resume')
    return edit.process === 'merge' || (edit.process === 'rebase' && edit.step !== 'skip')
      ? undefined
      : [edit.process, '--' + edit.step]
  return targetArgs(edit)
}
function targetArgs(edit: Extract<RevisionEdit, { target: string }>): string[] {
  switch (edit.operation) {
    case 'branch':
      return ['branch', '--no-track', '--', edit.name, edit.target]
    case 'tag':
      return ['-c', 'tag.gpgSign=false', '-c', 'tag.forceSignAnnotated=false', 'tag', '--', edit.name, edit.target]
    case 'cherry-pick':
    case 'revert':
      return [edit.operation, '--no-edit', edit.target]
    case 'soft':
    case 'mixed':
      return ['reset', '--' + edit.operation, edit.target, '--']
    case 'merge':
      return ['merge', '--no-edit', '--no-autostash', edit.target]
    case 'rebase':
      return ['rebase', '--no-autostash', edit.target]
  }
}
export function revisionArgs(edit: RevisionEdit) {
  if (!v.is(revisionEdit, edit)) return undefined
  const command = args(edit)
  return command ? [...local, ...command] : undefined
}
