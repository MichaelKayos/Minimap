/**
 * Das Workflow-Board eines Fensters: der gelesene Stand der Features und
 * Tickets, was gerade zu sehen ist, und die Änderungen an Tickets
 * (.scratch/ai-workflow/spec.md).
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { canMove, columnOf, ticketOfSession } from '../../../shared/workflow/board'
import type { Ticket, TicketChange, WorkflowConfig, WorkflowSnapshot } from '../../../shared/workflow/model'
import { featureSessionPrompt, sessionName, sessionPrompt } from '../../../shared/workflow/prompt'
import { api } from '../app/api'
import { currentLanguage, m } from '../i18n'
import { errorText } from '../readable-error'
import { reportError } from '../report-error'
import { useTerminalsStore, type TicketLink } from './terminals'

export type WorkflowView = 'features' | 'board'

/** Eine Änderung, die nicht geschrieben wurde, weil sich die Datei inzwischen geändert hat. */
export interface Conflict {
  path: string
  change: TicketChange
}

export const useWorkflowStore = defineStore('workflow', () => {
  const terminals = useTerminalsStore()

  const snapshot = shallowRef<WorkflowSnapshot>()
  const config = shallowRef<WorkflowConfig>()
  const view = ref<WorkflowView>()
  const featureId = ref<string>()
  const ticketPath = ref<string>()
  const tab = ref<'overview' | 'markdown'>('overview')
  const query = ref('')
  /** Suche in der Feature-Übersicht. Bleibt beim Weg ins Board und zurück. */
  const featureQuery = ref('')
  const openOnly = ref(false)
  /** Was das geöffnete Ticket zuletzt meldete: Ablehnung, Fehler oder Erfolg. */
  const ticketNotice = ref<{ text: string; error: boolean }>()
  const conflict = shallowRef<Conflict>()
  /** Sessions, deren Verknüpfung nach dem Start scheiterte, je Session. */
  const failedLinks = ref(new Map<string, TicketLink & { sessionId: string }>())
  const configOpen = ref(false)
  const newFeatureOpen = ref(false)
  const newTicketOpen = ref(false)
  /** Tickets, an denen gerade geschrieben wird: keine zweite Änderung am selben Ticket. */
  const saving = ref(new Set<string>())
  const isBusy = (path: string): boolean => saving.value.has(path)
  /**
   * Eben Angelegtes, das sich öffnet, sobald der Wächter es gelesen hat. Wer
   * vorher woanders hingeht, will es nicht mehr sehen.
   */
  let openWhenRead: { ticket: string; notice: string; start: boolean } | { feature: string } | undefined

  /** Die gescheiterten Verknüpfungen eines Tickets. */
  const failedLinksOf = (path: string): (TicketLink & { sessionId: string })[] =>
    [...failedLinks.value.values()].filter((link) => link.path === path)

  const tickets = computed(() => snapshot.value?.tickets ?? [])
  const features = computed(() => snapshot.value?.features ?? [])
  const feature = computed(() => features.value.find(({ id }) => id === featureId.value))
  const featureTickets = computed(() =>
    tickets.value.filter((ticket) => ticket.feature === featureId.value).sort((a, b) => Number(a.number) - Number(b.number)))
  const ticket = computed(() => tickets.value.find(({ path }) => path === ticketPath.value))

  function ticketsOf(id: string): Ticket[] {
    return tickets.value.filter(({ feature: owner }) => owner === id)
  }

  const typeName = (type: string): string => m().workflow.types[type] ?? type
  const columnTitle = (id: string): string => config.value?.columns.find((column) => column.id === id)?.title ?? id

  let following = false
  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    api.workflow.onSnapshot((next) => {
      snapshot.value = next
      const wanted = openWhenRead
      if (wanted && 'ticket' in wanted && next.tickets.some(({ path }) => path === wanted.ticket)) {
        openWhenRead = undefined
        openTicket(wanted.ticket)
        notify(wanted.notice)
        if (wanted.start) void startTicketSession(wanted.ticket)
      } else if (wanted && 'feature' in wanted && next.features.some(({ id }) => id === wanted.feature)) {
        openWhenRead = undefined
        showBoard(wanted.feature)
      }
    })
    api.workflow.onConfigChanged((next) => (config.value = next))
    api.workflow.config().then((next) => (config.value = next)).catch((error: unknown) => reportError('Workflow-Einstellungen lesen', error))
    api.workflow.show()
    terminals.onTicketSessionStarted((link, sessionId) => void linkSession({ ...link, sessionId }))
  }

  function showFeatures(): void {
    openWhenRead = undefined
    view.value = 'features'
    ticketPath.value = undefined
  }

  function showBoard(id: string): void {
    if (id !== featureId.value) {
      query.value = ''
      openOnly.value = false
      ticketPath.value = undefined
    }
    featureId.value = id
    view.value = 'board'
  }

  function close(): void {
    openWhenRead = undefined
    view.value = undefined
    ticketPath.value = undefined
  }

  function openTicket(path: string): void {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return
    showBoard(found.feature)
    if (ticketPath.value !== path) {
      tab.value = 'overview'
      ticketNotice.value = undefined
      conflict.value = undefined
    }
    ticketPath.value = path
  }

  /** Aus einer Session zum Ticket: Das Vollbild weicht dem Board. */
  function openTicketOfSession(sessionId: string): void {
    const found = ticketOfSession(tickets.value, sessionId)
    if (!found) return
    terminals.back()
    openTicket(found.path)
  }

  /**
   * Ein eben angelegtes Ticket öffnen, sobald der Wächter es gelesen hat. Mit
   * `start` startet dann gleich eine Session daran (Einstellung `ticketSession`).
   */
  function openCreated(path: string, notice: string, start = false): void {
    if (!tickets.value.some((one) => one.path === path)) {
      openWhenRead = { ticket: path, notice, start }
      return
    }
    openTicket(path)
    notify(notice)
    if (start) void startTicketSession(path)
  }

  /** Ein eben angelegtes Feature: sein Board, sobald der Wächter es gelesen hat. */
  function openCreatedFeature(id: string): void {
    if (features.value.some((one) => one.id === id)) showBoard(id)
    else openWhenRead = { feature: id }
  }

  function closeTicket(): void {
    ticketPath.value = undefined
    ticketNotice.value = undefined
    conflict.value = undefined
  }

  /** Setzt den Stand eines Tickets sofort, bis der Wächter den Ordner neu gelesen hat. */
  function replaceTicket(next: Ticket): void {
    const current = snapshot.value
    if (!current) return
    snapshot.value = { ...current, tickets: current.tickets.map((one) => (one.path === next.path ? next : one)) }
  }

  function notify(text: string, error = false): void {
    ticketNotice.value = { text, error }
  }

  /**
   * Schreibt eine Änderung. Hat sich die Datei geändert, bleibt sie, wie sie
   * ist: Die Ansicht zeigt den neuen Stand, die Änderung bleibt zum erneuten
   * Anwenden stehen. `true`, wenn sie geschrieben ist.
   */
  async function update(path: string, change: TicketChange, success?: string): Promise<boolean> {
    const current = tickets.value.find((one) => one.path === path)
    if (!current) return false
    if (saving.value.has(path)) {
      if (path === ticketPath.value) notify(m().workflow.ticket.saving)
      else terminals.showNotice(m().workflow.ticket.saving)
      return false
    }
    saving.value.add(path)
    try {
      const result = await api.workflow.update({ path, hash: current.hash, change })
      const text = m().workflow.ticket
      if (result.kind === 'saved') {
        replaceTicket(result.ticket)
        if (conflict.value?.path === path) conflict.value = undefined
        if (path === ticketPath.value) ticketNotice.value = success ? { text: success, error: false } : undefined
        return true
      }
      if (result.kind === 'changed') {
        if (result.ticket) replaceTicket(result.ticket)
        conflict.value = { path, change }
        if (path === ticketPath.value) notify(text.conflict, true)
        else terminals.showNotice(text.conflict)
        return false
      }
      const message = result.kind === 'refused' ? text.refused[result.reason] : text.writeFailed(result.message)
      if (path === ticketPath.value) notify(message, true)
      else terminals.showNotice(message)
      return false
    } catch (error) {
      const message = m().workflow.ticket.writeFailed(errorText(error))
      if (path === ticketPath.value) notify(message, true)
      else terminals.showNotice(message)
      return false
    } finally {
      saving.value.delete(path)
    }
  }

  /** Die zurückgestellte Änderung auf den aktuellen Stand anwenden. */
  function reapply(): void {
    const pending = conflict.value
    if (!pending) return
    conflict.value = undefined
    void update(pending.path, pending.change)
  }

  function discardConflict(): void {
    conflict.value = undefined
    ticketNotice.value = undefined
  }

  async function moveTicket(path: string, stage: string): Promise<void> {
    const found = tickets.value.find((one) => one.path === path)
    if (!found || !config.value || columnOf(found, config.value) === stage) return
    const done = await update(path, { kind: 'stage', stage }, m().workflow.board.moved(`#${found.number}`, columnTitle(stage)))
    if (done && path !== ticketPath.value) terminals.showNotice(m().workflow.board.moved(`#${found.number}`, columnTitle(stage)))
  }

  /** Öffnet den Dialog „Neue Session“ mit Name und Auftrag aus dem Ticket. */
  function startSession(path: string): void {
    const found = tickets.value.find((one) => one.path === path)
    const settings = config.value
    if (!found || !settings) return
    const owner = features.value.find(({ id }) => id === found.feature)
    const target = settings.sessionTarget
    const moveTo = target && target !== columnOf(found, settings) && canMove(found, target, settings)
      ? { id: target, title: columnTitle(target) }
      : undefined
    terminals.openDialog({
      name: sessionName(found),
      prompt: sessionPrompt(found, owner, settings, currentLanguage()),
      ticket: {
        path,
        label: `#${found.number}`,
        moveTo,
        defaultMove: !!moveTo,
        alreadyLinked: found.sessions.length > 0
      }
    })
  }

  /**
   * Nach „Neues Ticket“ gleich eine Session am Ticket, ohne Dialog: mit der
   * Vorlage für Tickets und den gemerkten Optionen, im Ordner der Umgebung.
   * Nach dem Start hängt sie am Ticket, das in die Zielspalte wechselt.
   */
  async function startTicketSession(path: string): Promise<void> {
    const found = tickets.value.find((one) => one.path === path)
    const settings = config.value
    if (!found || !settings?.ticketSession) return
    const owner = features.value.find(({ id }) => id === found.feature)
    const target = settings.sessionTarget
    const stage = target && target !== columnOf(found, settings) && canMove(found, target, settings) ? target : undefined
    try {
      const { choices } = await api.newSession.form()
      await terminals.startNewSession({
        ...choices,
        folder: '',
        name: sessionName(found),
        prompt: sessionPrompt(found, owner, settings, currentLanguage())
      }, { path, stage })
    } catch (error) {
      reportError('Session zum Ticket starten', error)
      terminals.showNotice(m().workflow.newTicket.sessionFailed(errorText(error)))
    }
  }

  /**
   * Nach dem Anlegen eines Features gleich eine Session mit der Vorlage für
   * Features, wenn die Einstellung es will: Sie fragt den Nutzer nach dem
   * Feature und schreibt daraus Spezifikation und Tickets. Model, Effort und
   * Berechtigungen sind die gemerkten; gestartet wird im Ordner der Umgebung, weil die Pfade der
   * Vorlage relativ zu ihm sind.
   */
  async function startFeatureSession(feature: { title: string; path: string; description: string; ticket?: string | undefined }): Promise<void> {
    const settings = config.value
    if (!settings?.featureSession) return
    try {
      const { choices } = await api.newSession.form()
      // Wie beim Start aus einem Ticket: Nach dem Start hängt die Session am Ticket „Erstes Konzept“, das in die Zielspalte wechselt.
      const ticket = feature.ticket ? { path: feature.ticket, stage: settings.sessionTarget || undefined } : undefined
      await terminals.startNewSession({
        ...choices,
        folder: '',
        name: feature.title,
        prompt: featureSessionPrompt(feature, settings, currentLanguage())
      }, ticket)
    } catch (error) {
      reportError('Session zum Feature starten', error)
      terminals.showNotice(m().workflow.newFeature.sessionFailed(errorText(error)))
    }
  }

  /**
   * Nach dem Start: Session-ID ans Ticket, auf Wunsch neue Spalte. Ändert sich
   * die Datei gleichzeitig, versucht die App es einmal mit dem neuen Stand:
   * Die Verknüpfung ergänzt nur. Scheitert es, bleibt sie zum Wiederholen.
   */
  async function linkSession(link: TicketLink & { sessionId: string }): Promise<void> {
    const change: TicketChange = { kind: 'linkSession', sessionId: link.sessionId, stage: link.stage }
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = tickets.value.find((one) => one.path === link.path)
      if (!current) break
      const result = await api.workflow.update({ path: link.path, hash: current.hash, change }).catch(() => undefined)
      if (result?.kind === 'saved') {
        replaceTicket(result.ticket)
        failedLinks.value.delete(link.sessionId)
        // Der Hinweis auf die gescheiterte Verknüpfung stimmt nicht mehr.
        if (terminals.notice?.text === m().workflow.ticket.linkFailed) terminals.closeNotice()
        return
      }
      if (result?.kind !== 'changed' || !result.ticket) break
      replaceTicket(result.ticket)
    }
    failedLinks.value.set(link.sessionId, link)
    terminals.showNotice(m().workflow.ticket.linkFailed)
  }

  function retryLink(sessionId: string): void {
    const pending = failedLinks.value.get(sessionId)
    if (pending) void linkSession(pending)
  }

  return {
    snapshot,
    config,
    view,
    featureId,
    feature,
    features,
    tickets,
    featureTickets,
    ticketsOf,
    ticketPath,
    ticket,
    tab,
    query,
    featureQuery,
    openOnly,
    ticketNotice,
    conflict,
    failedLinks,
    failedLinksOf,
    configOpen,
    newFeatureOpen,
    newTicketOpen,
    isBusy,
    typeName,
    columnTitle,
    follow,
    showFeatures,
    showBoard,
    close,
    openTicket,
    openTicketOfSession,
    openCreated,
    openCreatedFeature,
    closeTicket,
    notify,
    update,
    reapply,
    discardConflict,
    moveTicket,
    startSession,
    startFeatureSession,
    retryLink
  }
})
