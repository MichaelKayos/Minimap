import { createHash } from 'node:crypto'
import { stashListOf } from '../../shared/git/stashes'
import { failureReason } from '../../shared/git/action-outcome'
import { parseCheckoutStatus } from '../../shared/git/checkout-status'
import type { GitAction, GitActionOutcome } from '../../shared/git/git-actions'
import { messages } from '../../shared/i18n/current'
import { commitLocation } from './commit-review'
import type { Resources } from './action-resources'
import { failure, output, type PanelRun } from './panel-run'

type Removal = Extract<GitAction, { kind: 'stash-pop' | 'stash-drop' }>

export function stashStamp(target: Resources, list: string) {
  return createHash('sha256').update(commitLocation(target)).update(list).digest('hex')
}

async function selected(run: PanelRun, action: Removal) {
  if (!run.current() || !(await run.validate())) return
  const list = await run.cli.stashList(run.target.root)
  const raw = output(list)
  if (!raw || stashStamp(run.target, raw) !== action.proof || !run.current()) return
  const item = stashListOf(list)?.[action.index]
  return item?.index === action.index && item.hash === action.hash ? item : undefined
}

async function change(run: PanelRun, action: Removal, apply: boolean): Promise<GitActionOutcome> {
  const check = async () => !!(await selected(run, action))
  if (!(await check())) return failure(run.current() ? 'refused' : 'cancelled')
  const cli = run.cli.guarded?.(run.current, check, run.uncertain) ?? run.cli
  const repo = run.target.root
  const result = apply ? await cli.stashApply(repo, action.hash!) : await cli.stashDrop(repo, action.index)
  if ('reason' in result) {
    if (result.reason === 'timeout') {
      run.uncertain()
      return failure('uncertain')
    }
    return failure(run.current() ? 'refused' : 'cancelled')
  }
  if (result.exitCode === 0) return { ok: true }
  const status = output(await run.cli.status(repo))
  return failure(failureReason(action, result.exitCode, status ? parseCheckoutStatus(status) : undefined))
}

/** Nur manuell. Nach erfolgreichem Apply darf selbst ein Abbruch nie zur zweiten Anwendung führen. */
export async function removeStash(run: PanelRun, action: Removal): Promise<GitActionOutcome> {
  const item = await selected(run, action)
  if (!item) return failure('refused')
  if (action.kind === 'stash-drop') {
    const words = messages().gitStashes
    if (
      !(await run.confirm({
        title: words.dropTitle(item.index),
        body: [item.message ?? words.wip(item.branch), item.hash].join('\n'),
        action: words.dropAction
      }))
    )
      return failure('cancelled')
    return change(run, action, false)
  }
  const applied = await change(run, action, true)
  if (!applied.ok) return applied
  const dropped = await change(run, action, false)
  if (dropped.ok) return dropped
  return failure(dropped.reason === 'uncertain' ? 'applied-uncertain' : 'applied-kept')
}
