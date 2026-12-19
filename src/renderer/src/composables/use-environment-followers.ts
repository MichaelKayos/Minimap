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
import { useGitActionsStore } from '../stores/git-actions'
import { useNewSessionStore } from '../stores/new-session'
import { useNoticesStore } from '../stores/notices'
import { useSessionMenuStore } from '../stores/session-menu'
import { useNativeAutomations } from '../stores/native-automations'
import { useShellsStore } from '../stores/shells'
import { useSidebarStore } from '../stores/sidebar'
import { useStudioStore } from '../stores/studio'
import { useStudioDesignSystemsStore } from '../stores/studio-design-systems'
import { useStudioNotesStore } from '../stores/studio-notes'
import { useStudioAnchoringStore } from '../stores/studio-anchoring'
import { useStudioHandoffsStore } from '../stores/studio-handoffs'
import { useStudioCheckStore } from '../stores/studio-check'
import { useTerminalsStore } from '../stores/terminals'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorktreesStore } from '../stores/worktrees'
import { useWorkContextsStore } from '../stores/work-contexts'
import { useWorkContextStructureStore } from '../stores/work-context-structure'
import { useWorkContextLifecycleStore } from '../stores/work-context-lifecycle'
import { useWorkContextVersionsStore } from '../stores/work-context-versions'
import { useWorkContextSourcesStore } from '../stores/work-context-sources'
import { useWorkContextDerivationsStore } from '../stores/work-context-derivations'
import { useNativeContinuationStore } from '../stores/native-continuation'
import { useWorkContextExchangeStore } from '../stores/work-context-exchange'
import { useWorkContextExchangeReconcileStore } from '../stores/work-context-exchange-reconcile'
import { useWorkContextAssignmentsStore } from '../stores/work-context-assignments'
import { useWorkContextSuggestionsStore } from '../stores/work-context-suggestions'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useWorkContextEventsStore } from '../stores/work-context-events'
import { useWorkContextDeletionStore } from '../stores/work-context-deletion'
import { useWorktreePreparationStore } from '../stores/worktree-preparation'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { followOnce, switchedFollowers, useFollowers } from './use-followers'
import { recentOpensFollower } from './use-recent-opens'

/**
 * Die Stores, die dem Hauptprozess folgen, solange die Umgebung steht, und die Befehle
 * und Meldungen des Hauptprozesses für dieses Fenster (U8). `EnvironmentView` ruft es
 * auf; alles läuft in ihrem Scope und endet mit ihr (architecture/100, app-rahmen/51).
 * Die Stores der Erweiterungen (Store `plugin-slots`, erweiterungen/05) folgen nach denen des Kerns und vor den
 * Befehlen, nur solange ihre Erweiterung läuft (erweiterungen/08).
 */
export function useEnvironmentFollowers(commands: Handlers<WindowCommandId, void>): void {
  const slots = usePluginSlotsStore()
  const plugins = switchedFollowers(() => slots.followers)
  const notices = useNoticesStore()
  const windowCommands = {
    follow: followOnce(() => [
      followCommands(commands),
      onWindowNotice(({ message, detail }) => notices.showNotice(message, detail))
    ])
  }
  // Was der Nutzer öffnet, zählt als zuletzt verwendet (suche/05).
  const recentOpens = recentOpensFollower()
  useFollowers([...firstFollowers(), ...laterFollowers(), plugins, windowCommands, recentOpens])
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
    // Arbeitsstände: Änderungen aus anderen Fenstern und von Agenten (M15, Ticket 53).
    useWorkContextsStore(),
    // Struktur, Rechte und Freigaben der Arbeitsstände (M15, Ticket 54).
    useWorkContextStructureStore(),
    // Lebenszyklus, Archiv, Verknüpfungen und Zuordnung des Ordners (M15, Ticket 57).
    useWorkContextLifecycleStore(),
    useWorkContextVersionsStore(),
    // Zuordnung von Arbeitsständen und Arbeitskopien in beiden Richtungen (M15, Ticket 75).
    useWorkContextAssignmentsStore(),
    // Vorschläge der Agenten und Herkunft der Fassungen (M15, Ticket 61).
    useWorkContextSuggestionsStore(),
    // Sessions der Arbeitsstände, Anhang und Verwendungen des Grundkontexts (M15, Ticket 58).
    useWorkContextSessionsStore(),
    // Wissensquellen der gewählten Session (M15, Ticket 63).
    useWorkContextSourcesStore(),
    // Zustand der Ableitungen nach heutigen Rechten (M15, Ticket 64).
    useWorkContextDerivationsStore(),
    // Bestätigte Übergaben in neue Chats (M15, Ticket 70).
    useNativeContinuationStore(),
    // Technische Ereignisse, Vorgemerktes und Abschlussvorschlag (M15, Ticket 62).
    useWorkContextEventsStore(),
    // Eine offene Vorschau der Austauschfassung verfällt mit jeder Änderung des Stands (M15, Ticket 67).
    useWorkContextExchangeStore(),
    useWorkContextExchangeReconcileStore(),
    // Endgültig gelöschte Stände aus allen Ansichten räumen (M15, Ticket 72).
    useWorkContextDeletionStore(),
    // Die Schritte von „Vorbereiten“ (worktree-management/20).
    useWorktreePreparationStore(),
    // Ausgabe und Abfragen von Fetch, Pull und Push (git-integration/04).
    useGitActionsStore(),
    useNativeAutomations(),
    // Der Stand des Autopiloten für Knopf und Dialog (always-on-agents/08).
    useAutopilotStore(),
    useSidebarStore(),
    // Die Browser-Tabs des Studios: Stand der Gäste, Esc im Gast; endet die Umgebung, schließen sie (design-studio/09).
    useBrowserTabsStore(),
    // Markieren im Studio: Esc aus dem Gast, zweistufig wie Esc in der App (design-studio/13).
    useBrowserMarkingStore(),
    // Der Reiter „Studio“ (design-studio/08).
    useStudioStore(),
    // Die Designsysteme des Studios und ihr Abschnitt in der Seitenleiste (design-systems/05).
    useStudioDesignSystemsStore(),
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
