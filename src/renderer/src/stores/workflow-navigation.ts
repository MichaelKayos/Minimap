/**
 * Das Workflow-Board, Navigation und Filter: Übersicht, Epic, Board und
 * Ticket öffnen und verlassen, die Suche und die Filter. Die Ansicht selbst
 * hält der Store des Hauptbereichs (`view`, user-interface/02); Zurück und Vor setzen
 * sie dort, das Board folgt ihr hier.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { ticketOfSession } from '../../../shared/workflow/board'
import type { SettingValues } from '../../../shared/settings'
import { viaOf, type ViewEvent } from '../frame/view-reducer'
import type { ReleaseList } from '../frame/pages'
import type { TicketStart } from '../workflow/template-picker'
import { pendingNotice } from '../workflow/workflow-notices'
import { useReleasesStore } from './releases'
import { useSettingsStore } from './settings'
import { useViewStore, type NavigateHow } from './view'
import { useWorkflowNoticesStore } from './workflow-notices'
import { useWorkflowStateStore } from './workflow-state'
import type { SessionId } from '../../../shared/brands'

type WorkflowView = 'features' | 'board'

/** Das Feature des Boards, falls die Ansicht ein Board ist. */
const boardFeatureOf = (via: ReturnType<typeof viaOf>): string | undefined =>
  via?.kind === 'board' ? via.feature : undefined

/**
 * Eben Angelegtes, das sich öffnet, sobald der Wächter es gelesen hat
 * (`follow` in `stores/workflow-board.ts`). Wer vorher woanders hingeht, will es
 * nicht mehr sehen.
 */
type OpenWhenRead = { ticket: string; notice: string; start: TicketStart | undefined } | { feature: string }

/** Ein Ziel des Boards. */
type WorkflowTarget =
  | { kind: 'features'; epic?: string | undefined }
  | { kind: 'board'; feature: string }
  | { kind: 'ticket'; path: string }
  | { kind: 'review'; path: string }

export const useWorkflowNavigationStore = defineStore('workflow-navigation', () => {
  const state = useWorkflowStateStore()
  const boardNotices = useWorkflowNoticesStore()
  const mainView = useViewStore()
  const settings = useSettingsStore()
  const releases = useReleasesStore()
  mainView.answerReleases(releases.exists)

  const query = ref('')
  /** Suche in der Feature-Übersicht. Bleibt beim Weg ins Board und zurück. */
  const featureQuery = ref('')
  /** „Nur offene“: für alle Boards gleich, gemerkt in den Einstellungen. */
  const openOnly = computed(() => settings.values.workflowOpenOnly)
  /** Board oder Liste: ebenso für alle Boards gleich. */
  const layout = computed(() => settings.values.workflowLayout)
  /** Archivierte Tickets in einer eigenen Spalte zeigen. */
  const showArchived = ref(false)
  /** Eingestellte Features in der Übersicht zeigen. */
  const showSunset = ref(false)
  const openWhenRead = shallowRef<OpenWhenRead>()

  /** Das Epic hinter `epicId`, solange es das gibt: eingetragen oder von einem Feature genannt. Erst wenn Stand und Konfiguration gelesen sind. */
  const backEpic = computed(() => {
    const id = state.epicId
    if (!id || !state.snapshot || !state.config) return undefined
    // Auf dem Board gilt das Epic nur, solange das offene Feature noch dazugehört (sonst führt „Zurück“ in ein fremdes Epic).
    if (state.view === 'board' && state.feature?.epic !== id) return undefined
    const entry = state.config.epics.find((one) => one.id === id)
    if (entry) return { id, title: entry.title }
    return state.features.some((one) => one.epic === id) ? { id, title: id } : undefined
  })
  // Das geöffnete Epic ist weg (gelöscht, von außen entfernt): still nach oben.
  watch([() => state.snapshot, () => state.config, () => state.epicId], () => {
    if (state.epicId && state.snapshot && state.config && !backEpic.value) withoutEpic()
  })

  // Das geöffnete Release ist weg (Datei gelöscht oder umbenannt): still zurück zu den Releases.
  watch([() => releases.folder, () => mainView.releasePlace], () => {
    const place = mainView.releasePlace
    if (place?.fileName !== undefined && !releases.exists(place.fileName)) showReleases(place.list)
  })

  /** Was aus dem Board geht, räumt auf: das eben Angelegte, das offene Ticket, in der Übersicht den Hinweis. */
  function leaveBoard(now: WorkflowView | undefined): void {
    // Wer woanders hingeht, will das eben Angelegte nicht mehr sehen; ein dafür gemerkter Start entfällt mit.
    openWhenRead.value = undefined
    if (now === 'features') boardNotices.showNotice('board', undefined)
    state.ticketPath = undefined
  }

  /**
   * Eine Seite des Boards, auch aus dem Vollbild: Die Anordnung bleibt hinter
   * dem Board behalten (app-rahmen/43). Ein Wechsel, auch im Verlauf. `settle` zieht den Stand des Boards nach,
   * erst wenn der Wechsel steht: ohne Rückfrage noch in diesem Aufruf, nach „Abbrechen“ nie.
   */
  function showPage(event: ViewEvent, how: NavigateHow, settle?: () => void): Promise<boolean> {
    return mainView.navigate(event, settle ? { ...how, onCommit: settle } : how)
  }

  /** Geht zu einem Ziel des Boards; `true`: Es steht da. */
  function open(target: WorkflowTarget, how: NavigateHow = {}): Promise<boolean> {
    if (target.kind === 'board') return openBoard(target.feature, how)
    if (target.kind === 'ticket') return openTicketAt(target.path, how)
    if (target.kind === 'review') return showPage({ type: 'review', path: target.path }, how)
    return showPage({ type: 'features', epic: target.epic }, how, () => leaveBoard('features'))
  }

  /** Die Seite eines Epics: dieselbe Übersicht mit nur seinen Features. */
  const showEpic = (id: string): void => void open({ kind: 'features', epic: id })

  /** Dieselbe Ansicht ohne Epic: die Übersicht ganz oben, das Board ohne Rückweg ins Epic. */
  function withoutEpic(): void {
    if (!state.epicId) return
    const via = viaOf(mainView.view)
    if (via?.kind === 'board') void mainView.navigate({ type: 'board', feature: via.feature })
    else if (via?.kind === 'features') void mainView.navigate({ type: 'features' })
  }

  /** Eine Ebene hoch (Alt+←): vom Board ins Epic, aus dem es kam, sonst ins Feature Backlog; vom Epic und den Releases nach oben. */
  function showParent(): void {
    const place = mainView.releasePlace
    if (place) {
      if (place.fileName === undefined) showFeatures()
      else showReleases(place.list)
    } else if (state.view === 'board' && backEpic.value) showEpic(backEpic.value.id)
    else if (state.view === 'board' || state.epicId) showFeatures()
  }

  /** Das Feature Backlog, ganz oben. */
  const showFeatures = (): void => void open({ kind: 'features' })

  /** Die Ansicht „Releases“ (releases/04): offene als Bahnen oder abgeschlossene als Liste; ohne Angabe wie zuletzt. */
  function showReleases(list: ReleaseList = mainView.releasePlace?.list ?? 'open'): void {
    void showPage({ type: 'features', releases: list }, {}, () => leaveBoard('features'))
  }

  /** Die Seite eines Releases, benannt nach seiner Datei. Der Weg zurück führt in die Liste, aus der sie geöffnet wurde. */
  function showRelease(fileName: string): void {
    void showPage({ type: 'features', releases: mainView.releasePlace?.list ?? 'open', release: fileName }, {}, () =>
      leaveBoard('features')
    )
  }

  function setOpenOnly(value: boolean): void {
    settings.set('workflowOpenOnly', value)
  }

  function setLayout(value: SettingValues['workflowLayout']): void {
    settings.set('workflowLayout', value)
  }

  /** Wählt ein Feature; ein anderes beginnt ohne Suche, Hinweis und offenes Ticket. */
  function selectFeature(id: string): void {
    if (id !== state.featureId) {
      boardNotices.showNotice('board', undefined)
      query.value = ''
      showArchived.value = false
      state.ticketPath = undefined
    }
    state.featureId = id
  }

  function openBoard(id: string, how: NavigateHow, settle?: () => void): Promise<boolean> {
    // Der Rückweg führt nur ins Epic, zu dem das Feature gehört (nicht bei der Suche, nicht aus einer Session).
    const epic =
      state.epicId && state.features.find((one) => one.id === id)?.epic === state.epicId ? state.epicId : undefined
    return showPage({ type: 'board', feature: id, epic }, how, () => {
      selectFeature(id)
      settle?.()
    })
  }

  const showBoard = (id: string): void => void open({ kind: 'board', feature: id })

  function close(): void {
    leaveBoard(undefined)
    void mainView.navigate({ type: 'closeBoard' })
  }

  /**
   * Eintritt und Austritt (user-interface/10): Jeder Wechsel, auch Zurück und Vor,
   * setzt die Ansicht im Store des Hauptbereichs; das Board folgt ihr hier.
   */
  mainView.onNavigated(({ before, after }) => {
    const was = viaOf(before)
    const now = viaOf(after)
    // Wer ein Epic in der Übersicht verlässt oder ein anderes öffnet, beginnt ohne dessen Suche.
    if (was?.epic !== now?.epic && now?.kind === 'features') featureQuery.value = ''
    const feature = boardFeatureOf(now)
    if (feature !== undefined && feature !== boardFeatureOf(was)) selectFeature(feature)
    if (was?.kind !== now?.kind && now?.kind !== 'board') leaveBoard(now?.kind)
  })

  /** Im Verlauf steht der vollständige Pfad. Eine kurze ID muss eindeutig sein. */
  function openReview(id: string): void {
    const matches = state.tickets.filter((ticket) => ticket.path === id || ticket.feature + '/' + ticket.number === id)
    const ticket = matches.length === 1 ? matches[0] : undefined
    if (ticket) void open({ kind: 'review', path: ticket.path })
    else if (mainView.page === 'review') showFeatures()
  }

  async function openTicketAt(path: string, how: NavigateHow): Promise<boolean> {
    const found = state.tickets.find((one) => one.path === path)
    if (!found) return false
    return openBoard(found.feature, how, () => {
      if (state.ticketPath !== path) {
        // Eine nicht gespeicherte Änderung bleibt beim Ticket stehen und zeigt sich wieder.
        const waiting = state.pending.get(path)
        boardNotices.showNotice('ticket', waiting ? pendingNotice(waiting) : undefined)
      }
      state.ticketPath = path
    })
  }

  const openTicket = (path: string): void => void open({ kind: 'ticket', path })

  /** Aus einer Session zum Ticket: Das Vollbild weicht dem Board (`showPage`). */
  function openTicketOfSession(sessionId: SessionId): void {
    const found = ticketOfSession(state.tickets, sessionId)
    if (!found) return
    openTicket(found.path)
  }

  /** Ein eben angelegtes Feature: sein Board, sobald der Wächter es gelesen hat. */
  function openCreatedFeature(id: string): void {
    if (state.features.some((one) => one.id === id)) showBoard(id)
    else openWhenRead.value = { feature: id }
  }

  function closeTicket(): void {
    state.ticketPath = undefined
    boardNotices.showNotice('ticket', undefined)
  }

  return {
    backEpic,
    open,
    showEpic,
    withoutEpic,
    showParent,
    showFeatures,
    showReleases,
    showRelease,
    showBoard,
    selectFeature,
    close,
    openReview,
    openTicket,
    openTicketOfSession,
    closeTicket,
    openCreatedFeature,
    openWhenRead,
    query,
    featureQuery,
    showArchived,
    showSunset,
    openOnly,
    setOpenOnly,
    layout,
    setLayout
  }
})
