import { computed, onScopeDispose } from 'vue'
import { pathPlatformFor } from '../../../shared/path-containment'
import { api } from '../app/api'
import { useGitBranchStore } from '../stores/git-branch'
import { useEnvironmentStore } from '../stores/environment'
import { useWorktreesStore } from '../stores/worktrees'
import { checkoutName } from '../work-contexts/checkouts'
import { useMessages } from './use-i18n'

/**
 * Namen der Arbeitskopien dieser Umgebung (M15, Ticket 75): ihr Branch wie im Clickdummy, sonst ihr
 * Ordnername, beim Hauptordner ohne Branch das Wort „Hauptordner“. Dazu die Wahl zum Zuordnen: der
 * Hauptordner und alle Worktrees, deren Ordner noch da ist.
 */
export function useCheckoutNames() {
  const t = useMessages()
  const environment = useEnvironmentStore()
  const worktrees = useWorktreesStore()
  const gitBranch = useGitBranchStore()
  onScopeDispose(gitBranch.watch())
  const platform = pathPlatformFor(api.host.id)

  const naming = computed(() => ({
    environment: environment.environment?.path ?? '',
    mainBranch: gitBranch.branch,
    worktrees: worktrees.worktrees,
    mainWord: t.value.sidebar.worktreeList.mainFolder,
    platform
  }))
  const nameOf = (path: string): string => checkoutName(path, naming.value)
  /** Der Hauptordner zuerst, dann die Worktrees mit Ordner. */
  const choices = computed(() => {
    const root = environment.environment?.path
    const trees = worktrees.worktrees.filter((one) => one.state?.kind !== 'missing').map((one) => one.path)
    return root === undefined ? trees : [root, ...trees]
  })
  return { nameOf, choices }
}
