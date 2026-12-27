/**
 * Das Workflow-Board eines Fensters, Stand und Konfiguration: der gelesene
 * Stand der Features und Tickets, die Konfiguration mit ihrer Herkunft, was
 * gerade offen ist, und nicht gespeicherte Änderungen
 * (.scratch/workflow-board/specs/ai-workflow.md). Den Stand liefert `follow`
 * in `stores/workflow-board.ts`; die übrigen Teile des Boards stehen in den Stores
 * `workflow-*.ts` und kennen diesen.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { SaveConfigResult } from '../../../shared/contract/workflow'
import { reviewTickets as waitingTickets } from '../../../shared/workflow/review-list'
import { ticketProgressLookup } from '../../../shared/git/worktree-preselect'
import { moveRefusal, restorableTickets, statusColumn, type MoveRefusal } from '../../../shared/workflow/board'
import type {
  ConfigSource,
  Ticket,
  WorkflowConfig,
  WorkflowConfigState,
  WorkflowSnapshot
} from '../../../shared/workflow/model'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { errorText, fileProblemMessage } from '../errors/readable-error'
import type { PendingChange } from '../workflow/ticket-view'
import { useViewStore } from './view'
import { epicActions } from './workflow-epics'
import { priorityActions } from './workflow-priority'
import { markActions } from './workflow-marks'
import { configWrites } from './workflow-config-writes'

type WorkflowView = 'features' | 'board'

/** Was „Speichern“ in „Workflow konfigurieren“ ergab; `message` ist der Text für den Dialog. */
type SaveConfigOutcome =
  | { kind: 'saved' }
  | Extract<SaveConfigResult, { kind: 'invalid' }>
  | { kind: 'changed' | 'failed'; message: string }

export const useWorkflowStateStore = defineStore('workflow-state', () => {
  const mainView = useViewStore()

  const snapshot = shallowRef<WorkflowSnapshot>()
  const config = shallowRef<WorkflowConfig>()
  /** Woher `config` kommt: `.minimap/workflow.json` im Ordner (`repo`) oder diesem Rechner (`local`), workflow-board/41. */
  const configSource = ref<ConfigSource>('local')
  /** Die Voreinstellung des Ordners: neue Sessions in einem neuen Worktree (worktree-management/05). */
  const worktreeDefault = computed(() => config.value?.worktreeDefault ?? false)
  /** Bei `repo`: der gelesene Stand der Datei, für Speichern ohne Überschreiben. */
  const configHash = ref<string>()
  /** Es gibt `.minimap/workflow.json`, aber sie taugt nicht; dann gilt die lokale. */
  const configProblem = ref<WorkflowConfigState['problem']>()
  /** Features oder Board, auch unter einem Vollbild: aus der Ansicht des Hauptbereichs (user-interface/02). */
  const view = computed<WorkflowView | undefined>(() => mainView.workflowView)
  const featureId = ref<string>()
  /**
   * Das geöffnete Epic (workflow-board/49): in der Übersicht ihre Seite, im Board
   * das Epic, aus dem das Feature geöffnet wurde (der Rückweg). Teil der Ansicht
   * des Hauptbereichs (user-interface/02). Nicht gemerkt über Neustart oder
   * Umgebungswechsel; verschwindet das Epic, geht es still zurück nach oben.
   */
  const epicId = computed(() => mainView.epic)
  const ticketPath = ref<string>()
  /** Nicht gespeicherte Änderungen, je Ticket. */
  const pending = shallowRef(new Map<string, PendingChange>())

  function setPending(path: string, next: PendingChange | undefined): void {
    const map = new Map(pending.value)
    if (next) map.set(path, next)
    else map.delete(path)
    pending.value = map
  }

  const reviewTickets = computed(() => waitingTickets(snapshot.value, config.value))
  const tickets = computed(() => snapshot.value?.tickets ?? [])
  /** Für jede Blocker-Rechnung (`openBlockers`): Fassungen aus Worktrees, die im Hauptordner erledigt sind (Q58). */
  const doneInMain = computed(() => snapshot.value?.doneInMain ?? [])
  const features = computed(() => snapshot.value?.features ?? [])
  const feature = computed(() => features.value.find(({ id }) => id === featureId.value))
  const featureTickets = computed(() =>
    tickets.value
      .filter((ticket) => ticket.feature === featureId.value)
      .sort((a, b) => Number(a.number) - Number(b.number))
  )
  const ticket = computed(() => tickets.value.find(({ path }) => path === ticketPath.value))

  function ticketsOf(id: string): Ticket[] {
    return tickets.value.filter(({ feature: owner }) => owner === id)
  }

  /** Wie weit das Ticket ist, dem ein Worktree gehört: offen, in Prüfung oder erledigt (worktree-management/28). */
  const ticketProgressOf = computed(() => ticketProgressLookup(tickets.value, config.value))

  /** Ein eingestelltes Feature bekommt keine neue Arbeit: keine Session, kein neues Ticket. */
  const isSunset = (id: string | undefined): boolean => !!features.value.find((one) => one.id === id)?.sunset
  /** Warum ein Ticket nicht in diese Spalte darf, sonst `undefined`; der Text dazu steht in `workflow.moveRefusal`. */
  const moveRefusalOf = (ticket: Ticket, column: string): MoveRefusal | undefined =>
    config.value ? moveRefusal(ticket, column, config.value) : 'column'
  /** Tickets, die „Wiederbeleben“ zurücksetzen kann. */
  const restorableOf = (id: string): Ticket[] => restorableTickets(tickets.value, id)

  const typeName = (type: string): string => m().workflow.types[type] ?? type
  const columnTitle = (id: string): string => config.value?.columns.find((column) => column.id === id)?.title ?? id
  /** Die Spalte neuer Tickets: Sie sind `needs-triage` und stehen in der Spalte dieses Status (workflow-board/44). */
  const inboxColumn = computed(() => (config.value ? statusColumn('needs-triage', config.value) : undefined))

  function useConfigState(next: WorkflowConfigState): void {
    config.value = next.config
    configSource.value = next.source
    configHash.value = next.hash
    configProblem.value = next.problem
  }

  /**
   * Speichert die Konfiguration sofort: in `.minimap/workflow.json`, wenn sie von
   * dort kommt, sonst lokal. Hat sich die Datei inzwischen geändert, schreibt
   * die App nichts; der Dialog zeigt den Grund, der Stand ist dann der neue.
   * Nur über die Schlange `writes`.
   */
  async function saveNow(next: WorkflowConfig): Promise<SaveConfigOutcome> {
    const text = m().workflow
    try {
      const result = await api.workflow.saveConfig({
        config: next,
        ...(configHash.value ? { hash: configHash.value } : {})
      })
      if (result.kind === 'invalid') return result
      if (result.kind === 'failed')
        return { kind: 'failed', message: text.ticket.writeFailed(fileProblemMessage(result)) }
      useConfigState(result.state)
      return result.kind === 'saved' ? { kind: 'saved' } : { kind: 'changed', message: text.configSource.changed }
    } catch (error) {
      return { kind: 'failed', message: text.ticket.writeFailed(errorText(error)) }
    }
  }

  /**
   * „Im Repository speichern“: legt `.minimap/workflow.json` aus der lokalen
   * Konfiguration an. Ab dann gilt sie für alle im Team. `message`: was der
   * Dialog zeigt; `ok`, wenn die Datei jetzt gilt.
   */
  function storeConfigInRepo(): Promise<{ ok: boolean; message: string }> {
    return writes.serial(storeNow)
  }

  async function storeNow(): Promise<{ ok: boolean; message: string }> {
    const text = m().workflow.configSource
    try {
      const result = await api.workflow.storeConfigInRepo()
      if (result.kind === 'refused') return { ok: false, message: text.refused }
      if (result.kind === 'failed') {
        return { ok: false, message: m().workflow.ticket.writeFailed(fileProblemMessage(result)) }
      }
      useConfigState(result.state)
      return result.kind === 'saved' ? { ok: true, message: text.stored } : { ok: false, message: text.exists }
    } catch (error) {
      return { ok: false, message: m().workflow.ticket.writeFailed(errorText(error)) }
    }
  }

  async function beginAssignment(path: string) {
    const ticket = tickets.value.find((item) => item.path === path)
    if (!ticket) return true
    return api.workflow.beginAssignment({ path, hash: ticket.hash }).catch(() => false)
  }
  /** Jeder Schreibvorgang der Konfiguration, nacheinander und aus dem Stand nach dem vorigen (workflow-board/61). */
  const writes = configWrites({ config: () => config.value, save: saveNow })
  /** Schreibt, was `build` aus der dann geltenden Konfiguration baut („Workflow konfigurieren“). */
  const updateConfig = (build: (current: WorkflowConfig | undefined) => WorkflowConfig): Promise<SaveConfigOutcome> =>
    writes.update(build)
  const epicWork = epicActions({ config: () => config.value, features: () => features.value, update: writes.update })
  /** Die Priorität im Feature Backlog ordnen (workflow-board/61). */
  const priorityWork = priorityActions({ features: () => features.value, update: writes.update })
  /** Der Schalter „Autopilot“ an Feature und Epic (workflow-board/62). */
  const autopilotWork = markActions('autopilot', { features: () => features.value })
  /** Der Schalter „Fastlane“ am Feature (workflows/87). */
  const fastlaneWork = markActions('fastlane', { features: () => features.value })

  return {
    beginAssignment,
    snapshot,
    config,
    configSource,
    worktreeDefault,
    configHash,
    configProblem,
    useConfigState,
    updateConfig,
    storeConfigInRepo,
    epicWork,
    priorityWork,
    autopilotWork,
    fastlaneWork,
    tickets,
    reviewTickets,
    doneInMain,
    features,
    feature,
    featureTickets,
    ticket,
    ticketsOf,
    ticketProgressOf,
    view,
    featureId,
    epicId,
    ticketPath,
    pending,
    setPending,
    isSunset,
    typeName,
    columnTitle,
    inboxColumn,
    moveRefusalOf,
    restorableOf
  }
})
