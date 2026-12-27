/**
 * Der Branch des Ordners einer Session (native-agent-sessions/57): der der Arbeitskopie, in der er liegt, aus
 * Environment-, Git-Branch- und Worktree-Store (`sessionBranch`). Gemeinsam für **Kontext** im Sessionkopf und den
 * Reiter „Umgebung“.
 */
import { computed } from 'vue'
import { pathPlatformFor } from '../../../shared/path-containment'
import { api } from '../app/api'
import { sessionBranch } from '../sessions/native-environment'
import { useEnvironmentStore } from '../stores/environment'
import { useGitBranchStore } from '../stores/git-branch'
import { useWorktreesStore } from '../stores/worktrees'

export function useSessionBranch(folder: () => string | undefined) {
  const platform = pathPlatformFor(api.host.id)
  const environment = useEnvironmentStore()
  const git = useGitBranchStore()
  const worktrees = useWorktreesStore()
  return computed(() =>
    sessionBranch(folder(), worktrees.worktrees, { path: environment.environment?.path, branch: git.branch }, platform)
  )
}
