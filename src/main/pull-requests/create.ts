/** Einen PR anlegen: Branch und Arbeitskopie reservieren oder eine freie übernehmen, zuordnen, Datensatz schreiben. */
import type { AbsolutePath } from '../../shared/brands'
import { isSafeRefName } from '../../shared/git/ref-name'
import type { PrCreate, PrReason, PrResult, PullRequest } from '../../shared/pull-requests'
import { checkouts, persist } from './files'
import { copyTickets } from './package-tickets'
import { newRecord } from './records'
import { saveState } from './state'
import { open, type PrParts, type Workspace } from './workspace'

export function createCreation(parts: PrParts) {
  const { files, git, workContexts, prProfile } = parts

  async function existing(w: Workspace, input: PrCreate): Promise<PrResult<AbsolutePath>> {
    const path = w.catalog.branches.get(input.branch)
    if (!path) return { reason: 'missing' }
    const assigned = await workContexts.assignments(w.root)
    if (!('value' in assigned)) return { reason: 'unavailable' }
    const match = assigned.value.some(
      (link) => link.contextId === input.contextId && link.status === 'present' && link.path === path
    )
    if (!match) return { reason: 'forbidden' }
    const choices = await git.nativeFolders.list(w.root)
    if (!('value' in choices) || !choices.value.some((choice) => choice.path === path && !choice.busy))
      return { reason: 'busy' }
    return { value: path }
  }

  async function reserve(w: Workspace, branch: string, base: string, key: string): Promise<PrResult<AbsolutePath>> {
    const previous = w.state.pending[key]
    if (previous) {
      const real = w.catalog.branches.get(branch)
      return real && real === previous ? { value: real } : { reason: 'stale' }
    }
    if (w.catalog.branches.has(branch)) return { reason: 'conflict' }
    const made = await git.worktrees.create(w.root, {
      kind: 'new',
      base,
      short: key.slice(0, 10),
      pullRequestBranch: branch
    })
    if ('reason' in made) return { reason: made.reason === 'exists' ? 'conflict' : 'unavailable' }
    const path = (await checkouts(w.root, git)).get(branch)
    if (!path) return { reason: 'missing' }
    w.state.pending[key] = path
    if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    return { value: path }
  }
  async function validate(w: Workspace, input: PrCreate): Promise<PrReason | undefined> {
    const { branch, base, contextId } = input
    if (!input.title.trim() || !isSafeRefName(branch) || !isSafeRefName(base) || branch === base) return 'invalid'
    const context = await workContexts.as({ kind: 'user' }).read(w.root, contextId)
    if (!('value' in context)) return 'missing'
    if (context.value.state && context.value.state !== 'active') return 'blocked'
  }
  function duplicate(found: PullRequest, input: PrCreate): PrResult<PullRequest> {
    if (
      found.local &&
      found.contextId === input.contextId &&
      found.base === input.base &&
      found.worktree &&
      found.title === input.title
    )
      return { value: found }
    return { reason: 'conflict' }
  }
  return async function create(w: Workspace, input: PrCreate): Promise<PrResult<PullRequest>> {
    const { contextId, branch, base } = input
    const failure = await validate(w, input)
    if (failure) return { reason: failure }
    const found = w.view.items.find((p) => open(p) && p.branch === branch)
    if (found) return duplicate(found, input)
    const key = files.hash.sha256OfText(JSON.stringify([w.project, contextId, branch, base]))
    const checkout = input.reuse ? await existing(w, input) : await reserve(w, branch, base, key)
    if ('reason' in checkout) return checkout
    const path = checkout.value
    const assigned = await workContexts.assign(w.root, contextId, path)
    if (!('value' in assigned)) return { reason: 'conflict' }
    const item = newRecord('pr-' + key.slice(0, 20), input)
    item.worktree = path
    const copy = await copyTickets(parts, w.root, path, item, input.copyPackageTickets)
    if (copy) return { reason: copy }
    const stored = await persist(files, path, item)
    if ('value' in stored) {
      delete w.state.pending[key]
      w.state.order = [...w.view.items.filter(open).map((p) => p.id), item.id]
      if (!saveState(prProfile, w.project, w.state)) return { reason: 'stale' }
    }
    return stored
  }
}
