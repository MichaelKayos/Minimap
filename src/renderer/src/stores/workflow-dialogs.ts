/**
 * Das Workflow-Board, seine Dialoge: welcher offen ist (in `dialogs.open`),
 * und die gemerkte Wahl „Danach gleich eine Session starten“.
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useDialogsStore, type BoardDialog, type EpicDialog } from './dialogs'
import { useSettingsStore } from './settings'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useWorkflowStateStore } from './workflow-state'

/** Welcher Dialog eine Session startet: „Neues Ticket“ oder „Neuer Bug“ (workflow-board/39). */
type SessionChoiceKind = 'ticket' | 'bug'

export const useWorkflowDialogsStore = defineStore('workflow-dialogs', () => {
  const state = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const settings = useSettingsStore()
  const dialogs = useDialogsStore()

  /** Der offene Dialog des Boards; welcher Dialog offen ist, hält `dialogs.open` (app-rahmen/52). */
  const current = computed(() => (dialogs.open?.kind === 'board' ? dialogs.open.dialog : undefined))
  /** Der offene Dialog zu Epics (workflow-board/50). */
  const epicDialog = computed(() => (current.value?.kind === 'epic' ? current.value.epic : undefined))

  /** Öffnet `dialog`, wenn kein anderer offen ist (`dialogs.show`). */
  const show = (dialog: BoardDialog): boolean => dialogs.show({ kind: 'board', dialog })
  /** Schließt den offenen Dialog des Boards. */
  const close = (): void => dialogs.close('board')
  const openEpic = (epic: EpicDialog): boolean => show({ kind: 'epic', epic })
  /** „Neues Feature“, in `epic` oder im geöffneten Epic. */
  const openNewFeature = (epic?: string): boolean => show({ kind: 'new-feature', epic })

  /** „Feature bearbeiten“ aus der Übersicht: wählt das Feature, ohne die Ansicht zu wechseln. */
  function editFeature(id: string): void {
    navigation.selectFeature(id)
    show({ kind: 'edit-feature' })
  }

  /**
   * Die letzte Wahl „Danach gleich eine Session starten“ je Dialog, für alle
   * Fenster gemerkt (workflow-board/39). `undefined`: noch keine Wahl.
   */
  const sessionChoice = computed<Record<SessionChoiceKind, boolean | undefined>>(() => ({
    ticket: settings.values.workflowTicketSession,
    bug: settings.values.workflowBugSession
  }))

  /** Ob der Dialog das Häkchen „Danach gleich eine Session starten“ gesetzt anbietet: letzte Wahl, sonst die Konfiguration. */
  function sessionDefault(kind: SessionChoiceKind): boolean {
    return sessionChoice.value[kind] ?? !!state.config?.ticketSession
  }

  /** Merkt sich die Wahl des Dialogs, für alle Fenster. */
  function rememberSessionChoice(kind: SessionChoiceKind, value: boolean): void {
    if (sessionChoice.value[kind] === value) return
    settings.set(kind === 'ticket' ? 'workflowTicketSession' : 'workflowBugSession', value)
  }

  return {
    current,
    epicDialog,
    show,
    close,
    openEpic,
    openNewFeature,
    editFeature,
    sessionChoice,
    sessionDefault,
    rememberSessionChoice
  }
})
