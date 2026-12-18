/**
 * Reine Regeln und Anzeige-Helfer für Branches in der Git-Leiste
 * (git-integration/11, I11, I12, I18, I19, I24, I25): Sortierung,
 * Upstream-Stand, Sperrgründe beim Löschen, Zuordnung lokaler Branches zu
 * `origin`, Prüfung neuer Namen und Erkennung eines Wechsel-Stashes.
 */
import type { RemoteBranchInfo, LocalBranch } from '../../../shared/git/branches'
import type { GitActionReason } from '../../../shared/git/git-actions'
import { isSafeRefName } from '../../../shared/git/ref-name'
import type { Stash } from '../../../shared/git/stashes'
import { m } from '../composables/use-i18n'

/** Präfix für Stashes, die Minimap beim Branch-Wechsel anlegt (I11). */
const SWITCH_STASH_PREFIX = 'Minimap: '

/** Aktueller Branch zuerst, alle übrigen absteigend nach Commit-Zeit. */
export function sortLocalBranches(branches: readonly LocalBranch[]): LocalBranch[] {
  return [...branches].sort((a, b) => (a.current ? -1 : b.current ? 1 : b.time - a.time))
}

/** `↑n ↓m` für einen lokalen Branch; leer, wenn gleichauf oder ohne Upstream. */
export function branchSyncText(branch: Pick<LocalBranch, 'ahead' | 'behind'>): string {
  const parts: string[] = []
  if (branch.ahead > 0) parts.push(`↑${branch.ahead}`)
  if (branch.behind > 0) parts.push(`↓${branch.behind}`)
  return parts.join(' ')
}

/** Grund, warum der Mülleimer eines lokalen Branches gesperrt ist (I19), sonst `undefined`. */
export function localDeleteBlock(branch: Pick<LocalBranch, 'current' | 'worktree'>): string | undefined {
  const texts = m().gitBranches
  if (branch.current) return texts.deleteDisabledCurrent
  if (branch.worktree !== null) return texts.deleteDisabledWorktree(branch.worktree)
  return undefined
}

/** Der lokale Branch, dessen Upstream `origin/<remoteName>` ist, falls vorhanden. */
export function trackingLocalBranch(local: readonly LocalBranch[], remoteName: string): LocalBranch | undefined {
  const target = `origin/${remoteName}`
  return local.find((branch) => branch.upstream === target)
}

/** Ob eine Nutzereingabe ein gültiger neuer Branch-Name ist. */
export function isValidNewBranchName(raw: string): boolean {
  const name = raw.trim()
  return name.length > 0 && isSafeRefName(name)
}

/** Findet den neuesten automatischen Wechsel-Stash für `branch` (I11). */
export function findSwitchStash(stashes: readonly Stash[], branch: string): Stash | undefined {
  return stashes.find((stash) => stash.branch === branch && Boolean(stash.message?.startsWith(SWITCH_STASH_PREFIX)))
}

/** Grund einer fehlgeschlagenen Branch-Aktion als Wort. */
export function branchOutcomeText(reason: GitActionReason): string {
  const { gitActions, gitBranches } = m()
  return gitBranches.outcome(gitActions.reasons[reason])
}

export function remoteDelete(row: RemoteBranchInfo, defaultRemote: string | null | undefined, busy: boolean) {
  const words = m().gitBranches.remote
  if (row.name === defaultRemote) return { deleteDisabled: true, deleteTitle: words.defaultLocked }
  if (!row.proof || !row.tip) return { deleteDisabled: true, deleteTitle: words.deleteUnavailable }
  return { deleteDisabled: busy, deleteTitle: words.deleteTitle(row.name) }
}
