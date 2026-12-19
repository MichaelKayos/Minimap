/**
 * Die Quelle „Worktrees“ der Suche im Ordner (suche/03) als Beitrag der Kern-Erweiterung Worktrees
 * (`searchSources`, erweiterungen/08): der Hauptordner und die Worktrees, Klick öffnet die Ansicht des Worktrees
 * und zeigt seine Zeile in der Gruppe Worktrees unter Arbeitsstände (M15, Ticket 74, S-05).
 * Sie steht nach den Quellen der Inbox, vor Terminals, wie vorher im Rahmen.
 */
import type { SearchSource } from '../search/app-search'
import { worktreeSource } from '../search/sources/worktrees'
import { useGitBranchStore } from '../stores/git-branch'
import { useWorktreeGroupStore } from '../stores/worktree-group'
import { useWorktreesStore } from '../stores/worktrees'
import { useMessages } from './use-i18n'
import { useSidebarActions } from './use-sidebar-actions'

export function useWorktreeSearchSources(): readonly SearchSource[] {
  const t = useMessages()
  const worktrees = useWorktreesStore()
  const gitBranch = useGitBranchStore()
  const worktreeGroup = useWorktreeGroupStore()
  const sidebar = useSidebarActions()
  return [
    worktreeSource({
      read: () => ({
        messages: t.value,
        git: worktrees.support === 'git',
        mainBranch: gitBranch.branch,
        worktrees: worktrees.worktrees
      }),
      // Unter Arbeitsstände mit aufgeklappter Gruppe und Fokus auf seiner Zeile (M15, Ticket 74, S-05).
      open: (path) => {
        worktreeGroup.reveal()
        void sidebar.openWorktree(path).then(() => worktreeGroup.focusRow(path))
      }
    })
  ]
}
