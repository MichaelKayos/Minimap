/**
 * Das Workflow-Board eines Fensters, oben: folgt dem Hauptprozess und verteilt
 * die Stände auf die Stores des Boards, startet Sessions an Tickets und
 * Features (.scratch/workflow-board/specs/ai-workflow.md). Kennt alle anderen
 * Stores des Boards; keiner von ihnen kennt diesen.
 *
 * Die Teile: `workflow-state.ts` (Stand und Konfiguration),
 * `workflow-sessions.ts` (Tickets und ihre Sessions), `workflow-notices.ts`
 * (Hinweise), `workflow-navigation.ts` (Navigation und Filter),
 * `workflow-dialogs.ts` (Dialoge), `workflow-templates.ts` (Vorlagen),
 * `workflow-writes.ts` (Schreiben).
 */
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'
import type { AgentProviderId } from '../../../shared/agent-provider'
import { followValue } from '../../../shared/contract/follow-value'
import type { Ticket, WorkflowEpic, WorkflowSnapshot } from '../../../shared/workflow/model'
import { sessionName, type PromptEpic, type PromptFeature } from '../../../shared/workflow/prompt'
import { ticketEntry, type SessionTemplate } from '../../../shared/workflow/templates'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { errorText } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import type { TemplateChoice, TicketStart } from '../workflow/template-picker'
import { ticketFileTarget } from '../workflow/ticket-view'
import { phaseAction, phaseExplain } from '../workflow/ticket-words'
import { applyProviderOverrides, isEpicLink, templatePreset, type SessionLink } from '../sessions/dialog-preset'
import { useNewSessionStore } from './new-session'
import { useNoticesStore } from './notices'
import { useSessionPanesStore } from './session-panes'
import { useViewOpenStore } from './view-open'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useWorkflowNoticesStore } from './workflow-notices'
import { useWorkflowSessionsStore } from './workflow-sessions'
import { useWorkflowStateStore } from './workflow-state'
import { useWorkflowTemplatesStore } from './workflow-templates'
import { useWorkflowWritesStore } from './workflow-writes'
import { useWorktreesStore } from './worktrees'
import type { SessionId } from '../../../shared/brands'

/** Ein Ticket mit dem Worktree seiner geltenden Fassung (worktree-management/12). */
type TicketCopy = { path: string; worktree?: string | undefined }

/** Die Rückfrage vor einem neuen Start an einem Ticket, dessen Session noch läuft (session-templates/11). */
export interface StartQuestion {
  path: string
  sessionId: SessionId
  /** Alt+Klick: „Trotzdem neue starten“ öffnet den Dialog „Neue Session“ statt gleich zu starten. */
  withOptions?: boolean | undefined
}

export const useWorkflowBoardStore = defineStore('workflow', () => {
  const state = useWorkflowStateStore()
  const boardSessions = useWorkflowSessionsStore()
  const boardNotices = useWorkflowNoticesStore()
  const navigation = useWorkflowNavigationStore()
  const workflowTemplates = useWorkflowTemplatesStore()
  const writes = useWorkflowWritesStore()
  const sessionPanes = useSessionPanesStore()
  const newSessions = useNewSessionStore()
  const notices = useNoticesStore()

  /** Die offene Rückfrage „Zur Session wechseln“ oder „Trotzdem neue starten“. */
  const startQuestion = shallowRef<StartQuestion>()
  const findTicket = (path: string): Ticket | undefined => state.tickets.find((one) => one.path === path)

  /** Nur im E2E-Build: angehaltene Stände, siehe `follow`. */
  const e2eHold: { on: boolean; held?: WorkflowSnapshot | undefined } = { on: false }
  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => {
    // Der Stand kommt nur als Ereignis, ohne Anfrage dazu; darum ohne `followValue`.
    // Ein älterer Stand, der nach einem neueren ankommt, ändert nichts (architecture/82).
    let seenRevision = -1
    const stopSnapshot = api.workflow.onSnapshot((next) => {
      if (next.revision <= seenRevision) return
      seenRevision = next.revision
      if (__MINIMAP_E2E__ && e2eHold.on) {
        e2eHold.held = next
        return
      }
      useSnapshot(next)
    })
    // Nur im E2E-Build: Der Test hält neue Stände an, damit das Board beim
    // Schreiben sicher den alten Hash kennt (testarchitektur/63). Loslassen liefert
    // den letzten angehaltenen Stand nach.
    if (__MINIMAP_E2E__) {
      Object.assign(window, {
        minimapHoldWorkflow: (on: boolean) => {
          e2eHold.on = on
          const held = e2eHold.held
          e2eHold.held = undefined
          if (!on && held) useSnapshot(held)
        }
      })
    }
    function useSnapshot(next: WorkflowSnapshot): void {
      state.snapshot = next
      const wanted = navigation.openWhenRead
      if (wanted && 'ticket' in wanted && next.tickets.some(({ path }) => path === wanted.ticket)) {
        navigation.openWhenRead = undefined
        navigation.openTicket(wanted.ticket)
        boardNotices.notify(wanted.notice)
        if (wanted.start) void startTicketSession(wanted.ticket, wanted.start)
      } else if (wanted && 'feature' in wanted && next.features.some(({ id }) => id === wanted.feature)) {
        navigation.openWhenRead = undefined
        navigation.showBoard(wanted.feature)
      }
    }
    const stopConfig = followValue(api.workflow.onConfigChanged, api.workflow.config, state.useConfigState, {
      onError: (error) => reportError('Workflow-Einstellungen lesen', error)
    })
    const stopLinks = followValue(
      api.workflow.onPendingLinksChanged,
      api.workflow.pendingLinks,
      (next) => (writes.failedLinks = next),
      { onError: (error) => reportError('Verknüpfungen lesen', error) }
    )
    const stopTemplates = followValue(
      api.workflow.onTemplatesChanged,
      api.workflow.templates,
      (next) => (workflowTemplates.templateLists = next),
      { onError: (error) => reportError('Vorlagen lesen', error) }
    )
    // Scheitert das Lesen der Konfiguration, kommt nie ein Stand: Das Board zeigt dann einen Fehlerstand statt zu warten.
    api.workflow.show().catch((error: unknown) => {
      reportError('Workflow lesen', error)
      useSnapshot({ root: '', problem: 'unreadable', features: [], tickets: [], unreadable: [] })
    })
    newSessions.onTicketSessionStarted((link, sessionId) =>
      isEpicLink(link) ? void linkEpicSession(link.epic, sessionId) : void writes.writeLink({ ...link, sessionId })
    )
    return [stopSnapshot, stopConfig, stopLinks, stopTemplates]
  })

  /**
   * Ein eben angelegtes Ticket öffnen, sobald der Wächter es gelesen hat. Mit
   * `start` startet dann gleich eine Session daran (Haken im Dialog, letzte
   * Wahl oder Vorgabe `ticketSession`), mit der Vorlage des Einstiegs („Neues
   * Ticket“, „Neuer Bug“) oder der im Auswahldialog gewählten, und zeigt sie
   * im Vollbild; „Zurück“ führt ins Board mit dem Ticket (workflow-board/53).
   * Die Wahl des Häkchens merkt sich der Dialog selbst (`rememberSessionChoice`).
   */
  function openCreated(path: string, notice: string, start?: TicketStart): void {
    if (!state.tickets.some((one) => one.path === path)) {
      navigation.openWhenRead = { ticket: path, notice, start }
      return
    }
    navigation.openTicket(path)
    boardNotices.notify(notice)
    if (start) void startTicketSession(path, start)
  }

  /**
   * Der Start an einer Ticket-Karte (session-templates/05): gleich eine
   * Session mit der Standard-Vorlage des Einstiegs (`bug-ticket` für Bugs,
   * sonst `ticket`) oder der im Auswahldialog gewählten, mit den gemerkten
   * Optionen, ohne den Dialog „Neue Session“. Das Ticket wandert in die
   * Zielspalte der Vorlage (`moveOf`).
   */
  function startSession(path: string, choice?: TemplateChoice): void {
    void startTicketSession(path, { choice })
  }

  /**
   * Der Start-Knopf an Karte und Details (session-templates/11): Läuft am
   * Ticket schon eine Session (`runningSessionOf`), fragt erst
   * `startQuestion`; sonst startet gleich die Standard-Vorlage. Der Start
   * aus dem Auswahldialog fragt nicht: Wer dort wählt, hat die Karte vor sich.
   */
  function requestStart(path: string, withOptions = false): void {
    const found = findTicket(path)
    if (!found) return
    const running = boardSessions.runningSessionOf(found)
    if (running) {
      startQuestion.value = { path, sessionId: running.id, ...(withOptions ? { withOptions } : {}) }
    } else startSession(path, withOptions ? workflowTemplates.optionsChoice(ticketEntry(found)) : undefined)
  }

  /** Woran eine Session am Ticket hängt, für Schalter und Vorauswahl. */
  const ticketStartSubject = (found: Ticket) => ({ ticket: found.path, feature: found.feature })

  /** Die Antwort auf die Rückfrage: zur laufenden Session, trotzdem neu starten oder nichts. */
  function answerStart(answer: 'open' | 'new' | 'cancel'): void {
    const question = startQuestion.value
    startQuestion.value = undefined
    if (!question || answer === 'cancel') return
    if (answer === 'new') {
      const found = findTicket(question.path)
      return startSession(
        question.path,
        question.withOptions && found ? workflowTemplates.optionsChoice(ticketEntry(found)) : undefined
      )
    }
    const session = boardSessions.findSession(question.sessionId)
    if (session) void sessionPanes.openSession(session)
  }

  /**
   * „Mit Optionen…“ an einem Ticket: der Dialog „Neue Session“ mit Name und
   * Prompt und dem Ticket-Block wie vor session-templates/05. Der Haken zum
   * Verschieben steht, wenn die Vorlage das Ticket nach rechts brächte
   * (`moveOf`), und ist dann gesetzt.
   */
  function ticketDialog(found: Ticket, template: SessionTemplate, prompt: string): void {
    const target = workflowTemplates.moveOf(found, template)
    const phase = boardSessions.phaseOf(found)
    newSessions.openDialog({
      name: sessionName(found),
      ...templatePreset(template),
      prompt,
      feature: found.feature,
      ticket: {
        path: found.path,
        label: `#${found.number}`,
        moveTo: target ? { id: target, title: state.columnTitle(target) } : undefined,
        defaultMove: !!target,
        alreadyLinked: found.sessions.length > 0,
        phase: { action: phaseAction(phase), explain: phaseExplain(phase) }
      }
    })
  }

  /** Startet gleich eine Session mit den gemerkten Optionen des Formulars, im Ordner der Umgebung, ohne Dialog. */
  async function startFromForm(
    name: string,
    prompt: string,
    link?: SessionLink,
    providerId?: AgentProviderId
  ): Promise<void> {
    const { choices } = await api.newSession.form()
    const merged = applyProviderOverrides(choices, { providerId })
    await newSessions.startNewSession({ ...merged, folder: '', name, prompt }, link)
  }

  /**
   * Eine Session am Ticket, ohne Dialog: mit der Vorlage aus `start` (sonst
   * der Standard-Vorlage des Einstiegs) und den gemerkten Optionen, im Ordner
   * der Umgebung. Nach dem Start hängt sie am Ticket und es wandert in die
   * Zielspalte der Vorlage, nach den Regeln von `sessionMove`: Ein neues
   * Ticket steht in der Triage und bleibt in seiner Spalte.
   *
   * Die Session kommt ins Vollbild, auch nach „Neues Ticket“ und „Neuer Bug“
   * (workflow-board/53): Dort zeigt der Start seine Schritte oder seinen Fehler.
   */
  async function startTicketSession(path: string, options: TicketStart = {}): Promise<void> {
    const found = findTicket(path)
    const settings = state.config
    const template =
      found && (options.choice?.template ?? workflowTemplates.defaultTemplate(options.entry ?? ticketEntry(found)))
    if (!found || !settings || !template || state.isSunset(found.feature)) return
    const stage = workflowTemplates.moveOf(found, template)
    const prompt = workflowTemplates.promptOf(options.choice ?? { template }, workflowTemplates.ticketSubject(found))
    if (options.choice?.withOptions || template.agent) {
      ticketDialog(found, template, prompt)
      return
    }
    try {
      // Den Worktree legt der Schalter fest, nicht die Vorlage (worktree-management/05).
      await useWorktreesStore().startAt(
        ticketStartSubject(found),
        state.worktreeDefault,
        { name: sessionName(found), prompt, providerId: template.provider, model: template.model },
        { path, stage }
      )
    } catch (error) {
      reportError('Session zum Ticket starten', error)
      notices.showNotice(m().workflow.newTicket.sessionFailed(errorText(error)))
    }
  }

  /**
   * Die Einrichtungs-Session (setup-onboarding/02), mit den gemerkten Optionen. Sie
   * hängt am Ticket „Einrichtung prüfen“, sobald das Board es gelesen hat; die
   * Spalte bleibt. Liest das Board es nicht binnen `wait` ms, startet sie ohne
   * Verknüpfung: Der Auftrag nennt das Ticket ohnehin.
   */
  async function startSetupSession(
    start: { prompt: string; name: string; ticket?: string | undefined; providerId?: AgentProviderId | undefined },
    wait = 5000
  ): Promise<void> {
    const linked = start.ticket !== undefined && (await ticketRead(start.ticket, wait))
    await startFromForm(start.name, start.prompt, linked ? { path: start.ticket! } : undefined, start.providerId)
  }

  /** Wartet, bis das Board das Ticket kennt. `false` nach `wait` ms. */
  function ticketRead(path: string, wait: number): Promise<boolean> {
    const known = (): boolean => state.tickets.some((one) => one.path === path)
    if (known()) return Promise.resolve(true)
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        stop()
        resolve(false)
      }, wait)
      const stop = watch(
        () => state.tickets,
        () => {
          if (!known()) return
          clearTimeout(timer)
          stop()
          resolve(true)
        }
      )
    })
  }

  /**
   * Nach dem Anlegen eines Features gleich eine Session, wenn der Haken (oder
   * die Einstellung) es will: mit der Standard-Vorlage für „Neues Feature“
   * oder der im Auswahldialog gewählten. Die Vorgabe fragt den Nutzer nach dem
   * Feature und schreibt daraus Spezifikation und Tickets. Model, Effort und
   * Berechtigungen sind die gemerkten; gestartet wird im Ordner der Umgebung, weil die Pfade der
   * Vorlage relativ zu ihm sind.
   */
  async function startFeatureSession(
    feature: PromptFeature & {
      /** Ersetzt die Einstellung `featureSession`, wie der Haken im Dialog „Neues Feature“. */
      startSession?: boolean | undefined
      choice?: TemplateChoice | undefined
    }
  ): Promise<void> {
    const settings = state.config
    if (!settings || !(feature.startSession ?? settings.featureSession)) return
    const template = feature.choice?.template ?? workflowTemplates.defaultTemplate('new-feature')
    if (!template) return
    try {
      const { choices } = await api.newSession.form()
      // Wie beim Start aus einem Ticket: Nach dem Start hängt die Session am Ticket „Erstes Konzept“. Es ist
      // needs-triage und bleibt darum in seiner Spalte; ist es schon gelesen, gilt dieselbe Regel wie dort.
      const read = feature.ticket ? findTicket(feature.ticket) : undefined
      const ticket = feature.ticket
        ? { path: feature.ticket, stage: read ? workflowTemplates.moveOf(read, template) : undefined }
        : undefined
      const { title, path, description } = feature
      const prompt = workflowTemplates.promptOf(feature.choice ?? { template }, {
        kind: 'feature',
        feature: { title, path, description, ticket: feature.ticket }
      })
      // „Mit Optionen…“: derselbe Prompt und dieselbe Verknüpfung, Ordner und Modell im Dialog.
      if (feature.choice?.withOptions || template.agent)
        return newSessions.openDialog({ name: feature.title, prompt, link: ticket, ...templatePreset(template) })
      const merged = applyProviderOverrides(choices, { providerId: template.provider, model: template.model })
      await newSessions.startNewSession({ ...merged, folder: '', name: feature.title, prompt }, ticket)
    } catch (error) {
      reportError('Session zum Feature starten', error)
      notices.showNotice(m().workflow.newFeature.sessionFailed(errorText(error)))
    }
  }

  /**
   * „Neue Session“ im Board: gleich eine Session im Rahmen des Features, ohne
   * Ticket und ohne Dialog, danach am Feature selbst (sessions/54), mit den gemerkten Optionen und der Standard-Vorlage
   * für „Session im Feature“ oder der im Auswahldialog gewählten.
   */
  async function startBoardSession(id: string, choice?: TemplateChoice): Promise<void> {
    const owner = state.features.find((one) => one.id === id)
    const settings = state.config
    const template = choice?.template ?? workflowTemplates.defaultTemplate('feature-session')
    if (!owner || owner.sunset || !settings || !template) return
    try {
      const prompt = workflowTemplates.promptOf(choice ?? { template }, { kind: 'board', feature: owner })
      // Nach dem Start hängt die Session am Feature selbst (sessions/54).
      const link = { feature: owner.id }
      if (choice?.withOptions || template.agent)
        return newSessions.openDialog({
          name: owner.title,
          prompt,
          link,
          feature: owner.id,
          ...templatePreset(template)
        })
      // Den Worktree legt der Schalter neben „▶ Neue Session“ fest (worktree-management/05).
      await useWorktreesStore().startAt(
        { feature: owner.id },
        state.worktreeDefault,
        { name: owner.title, prompt, providerId: template.provider, model: template.model },
        link
      )
    } catch (error) {
      reportError('Session im Feature starten', error)
      notices.showNotice(m().workflow.board.sessionFailed(errorText(error)))
    }
  }

  /**
   * „Neue Session in diesem Epic“ (workflow-board/57): gleich eine Session mit
   * dem Epic und seinen nicht eingestellten Features im Prompt, ohne Dialog,
   * mit den gemerkten Optionen und der Standard-Vorlage für „Session im Epic“.
   * Sie hängt an keinem Ticket und keinem Feature: Der Sessions-Reiter kennt keine Epics
   * (Entscheidung 14). Nach dem Start merkt sich die App lokal, dass sie zum Epic gehört
   * (kosten/13), auch über „Mit Optionen …“. Ein nicht eingetragenes Epic hat die ID als
   * Titel und keine Beschreibung.
   */
  async function startEpicSession(id: string, choice?: TemplateChoice): Promise<void> {
    const template = choice?.template ?? workflowTemplates.defaultTemplate('epic-session')
    if (!state.config || !template) return
    const epic = epicSubject(id, state.config.epics)
    try {
      const prompt = workflowTemplates.promptOf(choice ?? { template }, { kind: 'epic', epic })
      const link = { epic: id }
      if (choice?.withOptions || template.agent)
        return newSessions.openDialog({ name: epic.title, prompt, link, ...templatePreset(template) })
      const { choices } = await api.newSession.form()
      const merged = applyProviderOverrides(choices, { providerId: template.provider, model: template.model })
      await newSessions.startNewSession({ ...merged, folder: '', name: epic.title, prompt }, link)
    } catch (error) {
      reportError('Session im Epic starten', error)
      notices.showNotice(m().workflow.board.sessionFailed(errorText(error)))
    }
  }

  /** Merkt die gestartete Session lokal beim Epic (kosten/13); scheitert es, sagt es ein Hinweis. */
  async function linkEpicSession(epic: string, sessionId: SessionId): Promise<void> {
    const result = await api.workflow.linkEpicSession({ epic, sessionId }).catch((error: unknown) => {
      reportError('Session mit dem Epic verknüpfen', error)
      return { kind: 'failed' as const }
    })
    if (result.kind !== 'saved') notices.showNotice(m().workflow.epic.sessionLinkFailed)
  }

  /** Das Epic mit seinen nicht eingestellten Features; ohne Eintrag mit der ID als Titel. */
  function epicSubject(id: string, epics: readonly WorkflowEpic[]): PromptEpic {
    const listed = epics.find((one) => one.id === id) ?? { title: id, description: '' }
    const features = state.features.filter((one) => one.epic === id && !one.sunset)
    return { id, title: listed.title, description: listed.description, features }
  }

  /**
   * „Datei öffnen“ eines Tickets: Gilt die Fassung aus einem Worktree, zeigt die
   * Vorschau diese Kopie nur lesend in einem eigenen Feld, mit dem Worktree im
   * Titel (worktree-management/23); welcher Ordner gilt, bestimmt der
   * Hauptprozess beim Lesen, nicht die Seite. Sonst zeigt sie die Datei.
   */
  function openTicketFile(ticket: TicketCopy): void {
    const viewOpen = useViewOpenStore()
    const target = ticketFileTarget(ticket)
    if (target.kind === 'ticketCopy') void viewOpen.open(target)
    else void viewOpen.showFile(target.path)
  }

  /**
   * „Im Standardprogramm öffnen“ in der Vorschau der Worktree-Kopie eines
   * Tickets (worktree-management/23): Welche Datei, bestimmt der Hauptprozess.
   * Öffnet das System sie nicht, sagt es ein Hinweis.
   */
  async function openTicketCopyExternally(path: string): Promise<void> {
    try {
      const opened = await api.workflow.openTicketFile({ path })
      if (opened.kind === 'failed') notices.showNotice(m().workflow.ticket.openFileFailed)
    } catch (error) {
      reportError('Ticketdatei im Worktree öffnen', error)
    }
  }

  /**
   * Klick auf ein Bild eines Tickets (worktree-management/12), wie
   * `openTicketFile`: Gilt die Fassung aus einem Worktree, öffnet der
   * Hauptprozess das Bild aus deren Ordner. Sonst zeigt die Vorschau `asset`,
   * das Bild im Hauptordner.
   */
  async function openTicketImage(ticket: TicketCopy, src: string, asset: string): Promise<void> {
    if (ticket.worktree) {
      try {
        const opened = await api.workflow.openTicketImage({ ticket: ticket.path, src })
        if (opened.kind === 'failed') notices.showNotice(m().workflow.images.openFailed)
        if (opened.kind !== 'main') return
      } catch (error) {
        reportError('Bild im Worktree öffnen', error)
        return
      }
    }
    void useViewOpenStore().showFile(asset)
  }

  return {
    openTicketFile,
    openTicketCopyExternally,
    openTicketImage,
    follow,
    startQuestion,
    requestStart,
    answerStart,
    startSession,
    startTicketSession,
    startFeatureSession,
    startBoardSession,
    startEpicSession,
    startSetupSession,
    openCreated
  }
})
