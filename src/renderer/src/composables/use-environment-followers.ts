import { useWorkflowRunsStore } from '../stores/workflow-runs'
import type { WindowCommandId } from '../../../shared/app-menu-commands'
import type { Handlers } from '../../../shared/commands'
import { onWindowNotice } from '../frame/window-notices'
import { followCommands } from '../menus/window-commands'
import { useBrowserMarkingStore } from '../stores/browser-marking'
import { useBrowserTabsStore } from '../stores/browser-tabs'
import { useAutopilotStore } from '../stores/autopilot'
import { useDeletingStore } from '../stores/deleting'
import { useDialogsStore } from '../stores/dialogs'
import { useEditingStore } from '../stores/editing'
import { useEntryMenuStore } from '../stores/entry-menu'
import { useExplorerStore } from '../stores/explorer'
import { useGitActionsStore } from '../stores/git-actions'
import { useInboxDelivery } from '../stores/inbox-delivery'
import { useInboxStore } from '../stores/inbox'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { useNewSessionStore } from '../stores/new-session'
import { useNoticesStore } from '../stores/notices'
import { useSessionMenuStore } from '../stores/session-menu'
import { useSessionsStore } from '../stores/sessions'
import { useNativeAutomations } from '../stores/native-automations'
import { useShellsStore } from '../stores/shells'
import { useSidebarStore } from '../stores/sidebar'
import { useStudioStore } from '../stores/studio'
import { useStudioNotesStore } from '../stores/studio-notes'
import { useStudioAnchoringStore } from '../stores/studio-anchoring'
import { useStudioHandoffsStore } from '../stores/studio-handoffs'
import { useStudioCheckStore } from '../stores/studio-check'
import { useTerminalsStore } from '../stores/terminals'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorktreesStore } from '../stores/worktrees'
import { useWorktreePreparationStore } from '../stores/worktree-preparation'
import { followOnce, useFollowers } from './use-followers'
import { recentOpensFollower } from './use-recent-opens'

/**
 * Die Stores, die dem Hauptprozess folgen, solange die Umgebung steht, und die Befehle
 * und Meldungen des Hauptprozesses für dieses Fenster (U8). `EnvironmentView` ruft es
 * auf; alles läuft in ihrem Scope und endet mit ihr (architecture/100, app-rahmen/51).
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
  // Was der Nutzer öffnet, zählt als zuletzt verwendet (suche/05).
  const recentOpens = recentOpensFollower()
  useFollowers([...firstFollowers(), ...laterFollowers(), inbox, deliveryFollower, windowCommands, recentOpens])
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

function workflowFollower() {
  const runs = useWorkflowRunsStore()
  return { follow: () => runs.follow() }
}

function laterFollowers() {
  return [
    useEntryMenuStore(),
    useWorkflowBoardStore(),
    workflowFollower(),
    // Die Worktrees der Umgebung: Erst mit ihnen gehören Sessions neben dem Ordner dazu (worktree-management/08).
    useWorktreesStore(),
    // Die Schritte von „Vorbereiten“ (worktree-management/20).
    useWorktreePreparationStore(),
    // Ausgabe und Abfragen von Fetch, Pull und Push (git-integration/04).
    useGitActionsStore(),
    useSessionsStore(),
    useNativeAutomations(),
    // Der Stand des Autopiloten für Knopf und Dialog (always-on-agents/08).
    useAutopilotStore(),
    useExplorerStore(),
    useWorkspaceLibraryStore(),
    useSidebarStore(),
    // Die Browser-Tabs des Studios: Stand der Gäste, Esc im Gast; endet die Umgebung, schließen sie (design-studio/09).
    useBrowserTabsStore(),
    // Markieren im Studio: Esc aus dem Gast, zweistufig wie Esc in der App (design-studio/13).
    useBrowserMarkingStore(),
    // Der Reiter „Studio“ (design-studio/08).
    useStudioStore(),
    // Die Rückmeldungen des Studios und „Kommentar hinzufügen“ (design-studio/15).
    useStudioNotesStore(),
    // Aufträge und ihr Zustelljournal (design-studio/17).
    useStudioHandoffsStore(),
    // Der Prüftab und seine Freigabe (design-studio/20).
    useStudioCheckStore(),
    // Ihre Ziele auf dem Dokument des aktiven Tabs wiederfinden (design-studio/19).
    useStudioAnchoringStore()
  ]
}
