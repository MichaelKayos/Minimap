/** Die gemerkten Worktrees der Läufe und was Git über sie sagt; gemeinsam für isolierte Schritte und Pull Requests. */
import type { AbsolutePath } from '../../../shared/brands'
import { parseWorktreeList } from '../../../shared/git/worktree-output'
import type { Disposable } from '../../ports/disposable'
import type { GitResult, GitWorkflow } from '../../ports/git'
import type { Checkout, WorkflowProfile } from '../../ports/workflow-profile'

export interface Sources {
  /** Die Schritte der Workflows aus dem Port `Git` (architecture/134). */
  git: GitWorkflow
  data: WorkflowProfile
  hash: (text: string) => string
  create: (
    root: AbsolutePath,
    base: string,
    short: string,
    signal?: AbortSignal,
    /** Der Branch eines Pull Requests (workflows/74): `existing`, wenn es ihn lokal schon gibt; sonst entsteht er. */
    pull?: { branch: string; existing: boolean }
  ) => Promise<{ path: string; branch: string } | undefined>
  /** Ein gefundener Worktree gilt sofort als Ordner der Umgebung: Der Start einer Session prüft das. */
  adopt?: ((root: AbsolutePath, path: string) => void) | undefined
  /** Hat der Autopilot diesen Worktree für diesen Branch angelegt? Unbekannt heißt nein (ADR 0029). */
  automatic: (root: AbsolutePath, tree: Checkout) => boolean
  /** Belegt einen Worktree für eine Änderung von Minimap, wenn niemand darin schreibt. */
  occupy: (
    root: AbsolutePath,
    path: AbsolutePath,
    runId: string
  ) => Promise<Disposable | { reason: 'checkout-busy' | 'worktree-missing' }>
  real: (path: string) => Promise<string | undefined>
  remove: (root: AbsolutePath, folder: AbsolutePath) => Promise<boolean>
}

export function read(data: Sources['data']) {
  const value = data.workspaces.read()
  return 'reason' in value ? undefined : (value.value?.slots ?? {})
}

/**
 * Vor dem Anlegen reservieren. Eine abgebrochene Anlage bleibt bis zur Klärung gesperrt. `first` belegt ohne
 * Reservierung: Den Worktree eines Branches führt Git nur einmal, ein zweiter Versuch findet ihn wieder.
 */
export function save(data: Sources['data'], key: string, value: Checkout | null, first?: 'first') {
  return (
    data.workspaces.change((current) => {
      const slots = current?.slots ?? {}
      if (slots[key] !== (value === null || first ? undefined : null)) return undefined
      return { slots: { ...slots, [key]: value } }
    }) === 'saved'
  )
}

export function output(read: GitResult<string, string>) {
  return 'value' in read ? read.value : undefined
}

export function text(read: GitResult<string, string>) {
  return output(read)?.trim()
}
export async function safe(git: Pick<GitWorkflow, 'safe'>, repo: string) {
  const result = await git.safe(repo)
  return 'value' in result && result.value
}

/** Warum ein Lauf an einem Pull Request dieses Repo nicht anfasst; `undefined`, wenn nichts dagegen spricht. */
export async function refusal(git: Pick<GitWorkflow, 'safe'>, repo: string) {
  const result = await git.safe(repo)
  if (!('value' in result)) return { reason: 'worktree-missing' } as const
  return result.value ? undefined : ({ reason: 'git-config' } as const)
}

/** Der geöffnete Ordner ist selbst ein Worktree: Von dort legt Minimap keinen weiteren an. Git nennt den Hauptordner zuerst. */
export async function linkedCheckout(parts: Pick<Sources, 'git' | 'real'>, root: AbsolutePath) {
  const listed = text(await parts.git.listWorktrees(root))
  const main = listed && parseWorktreeList(listed)?.[0]
  if (!main || (await parts.real(main.path)) === (await parts.real(root))) return undefined
  return { reason: 'linked-checkout' } as const
}

export async function verified(parts: Sources, root: AbsolutePath, entry: Checkout) {
  const listed = text(await parts.git.listWorktrees(root))
  const rows = listed && parseWorktreeList(listed)
  if (!rows) return false
  const found = rows.find((item) => item.branch === entry.branch && !item.prunable && !item.bare)
  if (!found || entry.path === root) return false
  return (await parts.real(found.path)) === entry.path && (await parts.real(entry.path)) === entry.path
}
