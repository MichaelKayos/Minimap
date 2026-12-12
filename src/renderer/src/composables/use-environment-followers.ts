import type { WindowCommandId } from '../../../shared/app-menu-commands'
import type { Handlers } from '../../../shared/commands'
import { onWindowNotice } from '../frame/window-notices'
import { followCommands } from '../menus/window-commands'
import { useDeletingStore } from '../stores/deleting'
import { useDialogsStore } from '../stores/dialogs'
import { useEditingStore } from '../stores/editing'
import { useEntryMenuStore } from '../stores/entry-menu'
import { useExplorerStore } from '../stores/explorer'
import { useInboxDelivery } from '../stores/inbox-delivery'
import { useInboxStore } from '../stores/inbox'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { useNewSessionStore } from '../stores/new-session'
import { useNoticesStore } from '../stores/notices'
import { useSessionMenuStore } from '../stores/session-menu'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { useSidebarStore } from '../stores/sidebar'
import { useTerminalsStore } from '../stores/terminals'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorktreesStore } from '../stores/worktrees'
import { useWorktreePreparationStore } from '../stores/worktree-preparation'
import { followOnce, useFollowers } from './use-followers'

/**
 * Die Stores, die dem Hauptprozess folgen, solange die Umgebung steht, und die Befehle
 * und Meldungen des Hauptprozesses für dieses Fenster (U8). `EnvironmentView` ruft es
 * auf; alles läuft in ihrem Scope und endet mit ihr (technik/179, app-rahmen/51).
 */
export function useEnvironmentFollowers(commands: Handlers<WindowCommandId, void>): void {
  const notices = useNoticesStore()
  const inbox = useInboxStore()
  const delivery = useInboxDelivery()
  const deliveryFollower = { follow: () => delivery.follow() }
  const windowCommands = {
    follow: followOnce(() => [
      followCommands(commands),
      onWindowNotice(({ message, detail }) => notices.showNotice(message, detail))
    ])
  }
  useFollowers([...firstFollowers(), ...laterFollowers(), inbox, deliveryFollower, windowCommands])
}

/** Die Stores in der Folge, in der sie folgen; geteilt nur, damit keine Funktion zu viele Hooks ruft. */
function firstFollowers() {
  return [
    useShellsStore(),
    useEditingStore(),
    useDeletingStore(),
    useTerminalsStore(),
    useNewSessionStore(),
    useDialogsStore(),
    useSessionMenuStore()
  ]
}

function laterFollowers() {
  return [
    useEntryMenuStore(),
    useWorkflowBoardStore(),
    // Die Worktrees der Umgebung: Erst mit ihnen gehören Sessions neben dem Ordner dazu (worktree-management/08).
    useWorktreesStore(),
    // Die Schritte von „Vorbereiten“ (worktree-management/20).
    useWorktreePreparationStore(),
    useSessionsStore(),
    useExplorerStore(),
    useWorkspaceLibraryStore(),
    useSidebarStore()
  ]
}
