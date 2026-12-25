import { revisionMessages } from '../../shared/i18n/git-revision'
import { executePlan } from './operation-plan'
import { historyLogOf } from '../../shared/git/history'
import { matchesPlan, type RebaseEdit } from '../../shared/git/rebase-plan'
import { workingStateOf } from '../../shared/git/working-changes'
import { OPERATION_MARKERS, operationFrom } from '../../shared/git/checkout-status'
import type { GitActionOutcome } from '../../shared/git/git-actions'
import { stagedStamp } from './commit-review'
import { processLanguage } from '../../shared/i18n/current'
import { output, type PanelRun } from './panel-run'

type Join = (...parts: string[]) => string
async function markers(run: PanelRun, join: Join) {
  const found = new Set<string>()
  for (const marker of OPERATION_MARKERS)
    if (await run.files.kind(join(run.target.gitDir, marker.name))) found.add(marker.name)
  return operationFrom(found)
}
async function localRange(run: PanelRun, edit: Extract<RebaseEdit, { mode: 'plan' }>) {
  const history = historyLogOf(await run.cli.history(run.target.root, edit.rows.length))
  if (!history || !matchesPlan(edit, history)) return false
  const oldest = history.at(-1)!
  return output(await run.cli.publishedRefs(run.target.root, oldest.hash)) === ''
}
async function valid(run: PanelRun, edit: RebaseEdit, join: Join) {
  const status = await run.cli.status(run.target.root, 'removal')
  const raw = output(status)
  if (!raw) return false
  const empty = { stdout: '', stderr: '', exitCode: 0 }
  const state = workingStateOf(raw, empty, empty)
  if (!state || state.head !== edit.head) return false
  const operation = await markers(run, join)
  if (edit.mode === 'plan')
    return !operation && state.branch === edit.branch && !state.changes.length && localRange(run, edit)
  if (operation !== 'rebase' || state.branch !== null) return false
  if (edit.mode === 'part')
    return state.changes.some((file) => file.staging !== 'unstaged') && stagedStamp(raw) === edit.stamp
  const amend = await run.files.readTextInside?.(run.target.gitDir, 'rebase-merge/amend', 256)
  return !state.changes.length && amend?.trim() === edit.head
}
function question(edit: RebaseEdit) {
  const words = revisionMessages[processLanguage()].rewrite
  if (edit.mode === 'split')
    return { title: words.split, action: words.split, body: edit.head + '\n' + words.splitHint }
  if (edit.mode === 'part') return { title: words.part, action: words.part, body: edit.head + '\n' + edit.message }
  const todo = edit.rows
    .map((row) => [row.step, row.hash, row.step === 'reword' ? row.message : ''].join(' '))
    .join('\n')
  return {
    title: words.title,
    action: words.start,
    body: [words.warning, edit.branch, edit.head, '→ ' + edit.base, todo].join('\n')
  }
}
export async function runRebasePlan(
  run: PanelRun,
  edit: RebaseEdit,
  join: Join,
  execute: (verify: () => Promise<boolean>) => Promise<GitActionOutcome>
) {
  return executePlan(run, question(edit), () => valid(run, edit, join), execute)
}
