/**
 * Das Workflow-Board, seine Dialoge: welcher offen ist, womit er vorbelegt
 * ist, und die gemerkte Wahl „Danach gleich eine Session starten“.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { useSettingsStore } from './settings'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useWorkflowStateStore } from './workflow-state'

/** Welcher Dialog eine Session startet: „Neues Ticket“ oder „Neuer Bug“ (workflow-board/39). */
type SessionChoiceKind = 'ticket' | 'bug'

export const useWorkflowDialogsStore = defineStore('workflow-dialogs', () => {
  const state = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const settings = useSettingsStore()

  const configOpen = ref(false)
  const newFeatureOpen = ref(false)
  /** Das Epic, in dem „Neues Feature“ anlegt (⋯-Menü der Epic-Karte); sonst gilt das geöffnete Epic. */
  const newFeatureEpic = ref<string>()
  watch(newFeatureOpen, (open) => {
    if (!open) newFeatureEpic.value = undefined
  })
  /** „Neues Feature“, mit `epic` vorbelegt. */
  function openNewFeature(epic?: string): void {
    newFeatureEpic.value = epic
    newFeatureOpen.value = true
  }
  /**
   * Der Dialog zu Epics, der gerade offen ist (workflow-board/50): `new`, `register`
   * (ein nur über `epic:` bekanntes Epic eintragen), `edit`, `delete`, `assign`
   * (Features in ein Epic) und `pick` („Epic …“ an einem Feature).
   */
  const epicDialog = shallowRef<
    | { kind: 'new' }
    | { kind: 'register' | 'edit' | 'delete' | 'assign'; id: string }
    | { kind: 'pick'; feature: string }
  >()
  const newTicketOpen = ref(false)
  /** „Neuer Bug“: derselbe Dialog mit den Feldern eines Bugs. */
  const newBugOpen = ref(false)
  const sunsetOpen = ref(false)
  const editFeatureOpen = ref(false)

  /** „Feature bearbeiten“ aus der Übersicht: wählt das Feature, ohne die Ansicht zu wechseln. */
  function editFeature(id: string): void {
    navigation.selectFeature(id)
    editFeatureOpen.value = true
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
    configOpen,
    newFeatureOpen,
    newFeatureEpic,
    openNewFeature,
    epicDialog,
    newTicketOpen,
    newBugOpen,
    sunsetOpen,
    editFeatureOpen,
    editFeature,
    sessionChoice,
    sessionDefault,
    rememberSessionChoice
  }
})
