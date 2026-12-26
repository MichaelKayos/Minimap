/**
 * Legt die Branches des Repositorys über die Datensätze der Arbeitskopien (remote-control/32, ADR 0061): Was nur in einem
 * Branch liegt, kommt dazu, und was in main angekommen ist, gilt als erledigt. Rein; Git liest der Adapter.
 */
import { githubOf } from '../../shared/pr-platform'
import type { PullRequest } from '../../shared/pull-requests'
import type { BranchTip, GitBranches } from '../ports/pull-request-git'
import type { Catalog } from './files'
import { parseRecord } from '../../shared/pull-request-record'
import { combine, type ProjectState } from './state'
import { open } from './workspace'

interface FromGit {
  /** Pull Requests, deren Datensatz aus einem Branch statt aus einer Arbeitskopie kommt. */
  items: PullRequest[]
  /** Kennungen der erledigten. */
  landed: Set<string>
  /** Branches ohne eigenen Datensatz. */
  unrecorded: BranchTip[]
}

const read = (texts: readonly string[], branch: string): PullRequest[] =>
  texts.flatMap((text) => parseRecord(text)?.item ?? []).filter((item) => item.branch === branch)

const same = (a: PullRequest, b: PullRequest): boolean =>
  JSON.stringify({ ...a, worktree: null }) === JSON.stringify({ ...b, worktree: null })

/** Der gültige Datensatz des Branches; `done`, wenn er selbst oder main ihn als geschlossen nennt. */
function recordOf(tip: BranchTip): PullRequest | 'done' | undefined {
  const own = read(tip.records, tip.name)
  const onMain = read(tip.onMain, tip.name)
  const closed = new Set([...own, ...onMain].filter((item) => !open(item)).map(({ id }) => id))
  const [newest] = (own.length ? own : onMain)
    .filter(({ id }) => !closed.has(id))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  return newest ?? (closed.size ? 'done' : undefined)
}

/** Ob die eigene Arbeitskopie des Branches seinen Datensatz hält; liegt der Branch auf dem Server vorn, gilt dessen Commit. */
function inOwnCheckout({ records, branches }: Catalog, tip: BranchTip): boolean {
  const checkout = branches.get(tip.name)
  const own = [...records.values()].find(({ item, root }) => item.branch === tip.name && root === checkout)
  if (own && tip.behindOrigin) own.item.commit = tip.commit
  return !!own
}

/** Nimmt den Datensatz aus dem Branch, wenn keine Arbeitskopie dieselbe Fassung hat. */
function fromTip(catalog: Catalog, record: PullRequest, { name, commit, at }: BranchTip): PullRequest | undefined {
  const copy = catalog.records.get(record.id)
  // Eine fremde Arbeitskopie hat dieselbe Fassung: Dort bleibt er änderbar wie bisher.
  if (copy && same(copy.item, record)) {
    copy.item.commit = commit
    return undefined
  }
  catalog.records.delete(record.id)
  catalog.conflicts.delete(record.id)
  const updatedAt = Math.max(record.updatedAt ?? 0, at)
  return { ...record, local: false, worktree: catalog.branches.get(name) ?? null, commit, updatedAt }
}

function fromBranches(catalog: Catalog, found: GitBranches | undefined): FromGit {
  const names = (found?.landed ?? []).map((path) => path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, ''))
  const result: FromGit = { items: [], landed: new Set(names), unrecorded: [] }
  const seen = new Set<string>()
  for (const tip of found?.tips ?? []) {
    const record = recordOf(tip)
    if (record === 'done' || inOwnCheckout(catalog, tip)) continue
    if (!record) {
      result.unrecorded.push(tip)
      continue
    }
    // Die Datei geht dem Commit vor, auch wenn sie sich nicht lesen lässt: Sie kann mehr wissen als er.
    if (catalog.unreadable.has(record.id)) continue
    if (seen.has(record.id)) {
      catalog.conflicts.add(record.id)
      continue
    }
    seen.add(record.id)
    const item = fromTip(catalog, record, tip)
    if (item) result.items.push(item)
  }
  return result
}

/** Verbindet ihn mit seinem Pull Request auf GitHub, wenn der Datensatz ihn noch nicht nennt. Azure DevOps koppelt nur ausdrücklich (ADR 0058). */
function linkByBranch(items: readonly PullRequest[], remote: readonly PullRequest[]): void {
  for (const item of items) {
    if (item.platform) continue
    const [match, ...more] = remote.filter((pr) => {
      const github = githubOf(pr)
      return open(pr) && github && !github.fork && pr.branch === item.branch
    })
    if (match && !more.length) item.platform = match.platform
  }
}

/** Alle Pull Requests aus Arbeitskopien, Branches und von der Plattform, und die Branches, zu denen kein offener bekannt ist. */
export function withBranches(state: ProjectState, catalog: Catalog, branches: GitBranches | undefined) {
  const found = fromBranches(catalog, branches)
  linkByBranch(found.items, state.remote)
  const items = combine(state, [...[...catalog.records.values()].map(({ item }) => item), ...found.items])
  for (const item of items) if (found.landed.has(item.id)) item.merged = item.closed = true
  const taken = new Set(items.filter((item) => open(item) && !item.platform?.fork).map(({ branch }) => branch))
  return { items, unassigned: found.unrecorded.filter(({ name }) => !taken.has(name)) }
}
