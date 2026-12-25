import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { StartSessionResult } from '../../../shared/session'
import type { StartScreen } from '../../../shared/terminal'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { confirmsInTerminal, type Failure } from '../../../shared/failure'
import { m } from '../composables/use-i18n'
import { readableFailure } from '../errors/readable-error'
import * as steps from '../sessions/start-steps'
import { templatePreset, type LaunchRequest, type DialogPreset, type SessionLink } from '../sessions/dialog-preset'
import { failedStart, progressUpdate } from './new-session-outcome'
import { createStartFollowUps } from './new-session-follow-ups'
import { useWorkflowStateStore } from './workflow-state'
import { useDialogsStore } from './dialogs'
import { useDrawerStore } from './drawer'
import { useNoticesStore } from './notices'
import type { Session } from '../../../shared/session'
import { useSettingsStore } from './settings'
import { targets } from '../../../shared/provider-settings'
import { NO_WORKTREE } from '../sessions/worktree-choice'
import { useProviderSettingsStore } from './provider-settings'
import { useStartupStore } from './startup'
import { useSessionPanesStore } from './session-panes'
import { useTerminalsStore } from './terminals'
import { startInput, type NewSessionState } from '../sessions/new-session-state'
import { sameContent, type Pane } from '../frame/layout'
import { useViewStore } from './view'
import type { DropTarget } from './view-panes'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { followCommands } from '../menus/window-commands'
import type { SessionId } from '../../../shared/brands'
import { usePersonalTargetStore } from './personal-target'
import { retryRequest } from '../sessions/new-session-form'

type StartDestination = Pick<NewSessionState, 'onStarted'>
type StartFailure = Extract<StartSessionResult, { ok: false }>

/** Direkt ins Ziel, solange es noch passt. Nach einer Rückfrage gilt das Ziel des Vollbildstarts. */
interface BackgroundTarget extends StartDestination {
  wanted(): boolean
  place(id: SessionId): void
}

/**
 * Der Start einer neuen Session: aus dem Dialog, als Schnellstart oder aus dem
 * Board. Den Stand der neuen Session und ihren Aufbau hält der
 * Terminals-Store; der Start ist aus ihm gezogen (user-interface/02).
 */
export const useNewSessionStore = defineStore('newSession', () => {
  const terminals = useTerminalsStore()
  const sessionPanes = useSessionPanesStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()
  const dialogs = useDialogsStore()
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
  const settings = useSettingsStore()
  const providerSettings = useProviderSettingsStore()
  const notices = useNoticesStore()
  let requestId = 0
  /** Erst die Antwort entscheidet, ob trotz Helferverlust eine Session entstand. */
  let blockedRequest: number | undefined
  /** Leere Felder, in denen gerade eine neue Session startet („Neue Session“ im Feld). */
  const startingPanes = shallowReactive(new Set<PaneId>())
  /** Verknüpft eine gestartete Session mit ihrem Ticket (Workflow-Board). */
  let linkTicket: ((link: SessionLink, sessionId: SessionId) => void) | undefined
  function onTicketSessionStarted(link: (link: SessionLink, sessionId: SessionId) => void): void {
    linkTicket = link
  }
  /**
   * Wer erfährt, dass ein Start aus Dialog oder Vollbild gelungen ist, mit dem Auftrag, mit dem er
   * lief: das Studio, um die Session ihrem Prototyp zuzuordnen (design-studio/08). Gibt die Abmeldung zurück.
   */
  const launchListeners = new Set<(sessionId: SessionId, request: LaunchRequest | undefined) => void>()
  function onSessionLaunched(listener: (sessionId: SessionId, request: LaunchRequest | undefined) => void) {
    launchListeners.add(listener)
    return (): void => void launchListeners.delete(listener)
  }
  /**
   * Der Schnellstart aus Menü und Kürzel: `true`, wenn ihn der Schalter
   * „Worktree“ der freien Session übernommen hat (worktree-management/05).
   */
  let quickStartInWorktree: (() => boolean) | undefined
  const onQuickStart = (route: () => boolean): void => void (quickStartInWorktree = route)
  /**
   * Der native Schnellstart (M15, Ticket 58, D47): `true`, wenn er bei nativem Standard einen Chat
   * rechts geöffnet hat; sonst bleibt es beim Dialog.
   */
  let nativeQuickStart: (() => Promise<boolean>) | undefined
  const onNativeQuickStart = (start: () => Promise<boolean>): void => void (nativeQuickStart = start)

  /**
   * Ob der gezeigte Start aus einem Workspace-Tab kam: Dann bekommt die Session danach ein Feld darin, sonst steht sie
   * im losen Tab (Entscheidung 22, app-rahmen/94).
   */
  let startedFromWorkspace = false
  /**
   * Der Start im losen Tab (app-rahmen/92). Ein Workspace-Tab bleibt stehen:
   * Dateien und Canvas behalten ihre Änderungen; kam der Start von dort, bekommt
   * die Session danach ein Feld darin (`showStartedSession`).
   */
  function showNewSession(state: NewSessionState): void {
    if (!view.newSessionShown) startedFromWorkspace = viewTabs.frontTab?.kind === 'workspace'
    terminals.newSession = state
    void view.navigate({ type: 'starting' })
  }

  function isStarting(): boolean {
    return !!terminals.newSession && terminals.newSession.failure === undefined
  }

  /**
   * Startet eine neue Session, mit `request` aus dem Dialog, ohne als
   * Schnellstart. Mit offener Anordnung bekommt sie ein Feld neben dem aktiven
   * (terminal/35), sonst zeigt sie sich im Vollbild. Läuft schon ein Start im
   * Vollbild, kommt nur er wieder nach vorn.
   */
  function startNewSession(request?: LaunchRequest, ticket?: SessionLink): Promise<void> {
    return request || ticket ? startBackground(request, ticket) : quickStart(false)
  }

  async function startNativeOrAsk(fromMenu: boolean) {
    if (!startup.sessionBlock && nativeQuickStart && (await nativeQuickStart())) return
    const shown = fromMenu ? view.worktree : undefined
    return openDialog(shown && { name: '', prompt: '', worktree: shown.path ?? NO_WORKTREE })
  }
  async function quickStart(fromMenu: boolean) {
    if (fromMenu || !providerSettings.current) await providerSettings.refreshBackground()
    if (!providerSettings.backgroundDefault || settings.values.preferredSessionKind === 'native') {
      return startNativeOrAsk(fromMenu)
    }
    if (fromMenu && quickStartInWorktree?.()) return
    await startBackground()
  }
  function startBackground(request?: LaunchRequest, ticket?: SessionLink): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    // Ein Workspace-Tab vorn bleibt: Die neue Session bekommt ein neues Feld neben dem aktiven (terminal/35,
    // Entscheidung 22). Ein neuer Worktree zeigt seine Vorbereitung im Vollbild, mit Ausgabe und „Trotzdem
    // starten“ (worktree-management/06); die Anordnung ist so lange beiseitegelegt, danach
    // kommt die Session wie beim Schnellstart in ein Feld darin.
    if (viewTabs.frontTab?.kind === 'workspace' && request?.worktree?.kind !== 'new')
      return startBeside(request, ticket)
    // Eine Seite oder der lose Tab vorn: Der Start kommt in den losen Tab und ersetzt dessen Inhalt; ein
    // Workspace-Tab dahinter bleibt, wie er ist (Entscheidung 22).
    return startNewSessionNow(request, ticket)
  }

  function initialStart(request?: LaunchRequest, ticket?: SessionLink): NewSessionState {
    return { requestId: ++requestId, request, ticket, build: steps.startBuild(performance.now(), request) }
  }

  async function startNewSessionNow(
    request?: LaunchRequest,
    ticket?: SessionLink,
    { onStarted }: StartDestination = {}
  ): Promise<void> {
    // Der offene Dialog startet nur über sich selbst. Während „Umbenennen“
    // offen ist, wechselt nichts darunter.
    if (dialogs.busy()) return
    dialogs.close('app-search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const state: NewSessionState = {
      ...initialStart(request, ticket),
      ...(onStarted && { onStarted })
    }
    showNewSession(state)
    await launch(state)
  }

  /**
   * Ein Start in einem neuen Worktree, dessen Auftrag erst `prepare` fertig macht
   * (worktree-management/21): Der Aufbau steht sofort da, „Worktree wird
   * angelegt“ läuft, solange `prepare` Basis und Namen liest. Scheitert das,
   * scheitert der Schritt; „Erneut versuchen“ beginnt von vorn.
   */
  async function startPrepared(
    prepare: () => Promise<{ request: LaunchRequest } | { failure: Failure }>,
    ticket?: SessionLink
  ): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy()) return
    dialogs.close('app-search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const startedAt = performance.now()
    const state: NewSessionState = {
      requestId: ++requestId,
      ticket,
      build: steps.startBuild(startedAt, { worktree: { kind: 'new' } }),
      again: () => startPrepared(prepare, ticket)
    }
    showNewSession(state)
    const prepared = await prepare().catch((error: unknown) => ({ failure: readableFailure(error) }))
    if (terminals.newSession?.requestId !== state.requestId) return
    // „Abbrechen“, bevor ein Start im Hauptprozess lief (worktree-management/19): kein Worktree, kein Start.
    if (terminals.newSession.build.cancelling) {
      const failure: Failure = { kind: 'worktree-cancelled', message: m().start.steps.cancelled.worktree }
      return showNewSession(failedStart(terminals.newSession, { failure }, performance.now()))
    }
    if ('failure' in prepared) return showNewSession(failedStart(state, prepared, performance.now()))
    // Mit dem Auftrag kennt der Aufbau auch die Vorbereitung; seine Uhr läuft seit dem Klick.
    const { request } = prepared
    const launched: NewSessionState = {
      requestId: state.requestId,
      request,
      ticket,
      build: steps.startBuild(startedAt, request)
    }
    terminals.newSession = launched
    await launch(launched)
  }

  /** Eine gestartete Session behält Aufbau und Ticket, auch wenn ihr Ziel inzwischen belegt ist. */
  async function launch(state: NewSessionState, terminal?: StartScreen, target?: BackgroundTarget): Promise<void> {
    const result = await launchRequest(state, terminal, target)
    const current = terminals.newSession?.requestId === state.requestId ? terminals.newSession : state
    if (!result.ok) {
      if (target) return backgroundFailed(current, result, target)
      return fullscreenFailed(current, result, terminal)
    }
    completeStart(current, result.sessionId, target)
  }

  async function launchRequest(
    state: NewSessionState,
    terminal?: StartScreen,
    target?: BackgroundTarget
  ): Promise<StartSessionResult> {
    if (state.ticket && 'path' in state.ticket) {
      if (!(await useWorkflowStateStore().beginAssignment(state.ticket.path)))
        return { ok: false, failure: { kind: 'invalid-input', message: m().workflow.board.assignmentFailed } }
      if (!target && (terminals.newSession?.requestId !== state.requestId || terminals.newSession.build.cancelling))
        return { ok: false, failure: { kind: 'worktree-cancelled', message: m().start.steps.cancelled.worktree } }
    }
    return usePersonalTargetStore().startTerminal(
      startInput(state, terminal),
      () => !!target || terminals.newSession?.requestId === state.requestId
    )
  }
  function completeStart(current: NewSessionState, sessionId: SessionId, target?: BackgroundTarget) {
    void providerSettings.remember(current.request?.providerId === 'gemini' ? targets.gemini : targets.background)
    // Ein schon angehängtes Terminal setzt seine Schritte fort.
    terminals.builds.set(
      sessionId,
      steps.continueWith(current.build, terminals.builds.get(sessionId), performance.now())
    )
    if (!target) terminals.newSession = undefined
    terminals.add(sessionId)
    if (!target) showStartedSession(sessionId, current)
    // Erst jetzt: Abbruch oder Fehler lassen das Ticket, wie es ist.
    if (current.ticket) linkTicket?.(current.ticket, sessionId)
    for (const listener of launchListeners) listener(sessionId, current.request)
    if (target?.wanted()) target.place(sessionId)
  }

  function fullscreenFailed(state: NewSessionState, result: StartFailure, terminal?: StartScreen): void {
    const current = { ...state, request: retryRequest(state.request, result) }
    // Verlangt Claude Code eine Bestätigung, geht es gleich ins Terminal: Dort
    // fragt es selbst. Scheitert schon der Start im Terminal, bleibt der Fehler.
    // Wie ein Fehler kommt die Frage nach vorn, auch wenn man woanders ist. Der
    // Schritt „Session gestartet“ läuft dabei weiter.
    if (confirmsInTerminal(result.failure) && !terminal && terminals.newSession?.requestId === state.requestId) {
      return showNewSession({ ...current, requestId: ++requestId, inTerminal: true })
    }
    // Auch wenn man inzwischen woanders ist: Sonst ginge der Fehler verloren.
    showNewSession(failedStart(current, result, performance.now(), blockedRequest === state.requestId))
  }

  function showStartedSession(id: SessionId, { onStarted }: StartDestination): void {
    if (onStarted) return onStarted(id)
    if (!view.newSessionShown) return
    // Kam der Start nicht aus einem Workspace-Tab, ersetzt die Session ihn im losen Tab (Entscheidung 22).
    if (!startedFromWorkspace || !view.arrangement) return terminals.activate(id)
    // Zurück zum Workspace-Tab; die Session bekommt dort ein Feld neben dem aktiven.
    void view.navigate([{ type: 'leave' }, { type: 'workspace' }])
    terminals.show(id)
  }

  /** Rückfragen und halbe Worktrees brauchen das Vollbild. Ein laufender Start behält es. */
  function backgroundFailed(state: NewSessionState, result: StartFailure, target: BackgroundTarget): void {
    if (confirmsInTerminal(result.failure)) {
      if (!target.wanted() || dialogs.busy() || isStarting()) return
      if (target.onStarted) useDrawerStore().closeRightDrawer()
      return showConfirmInTerminal(retryRequest(state.request, result), state.ticket, target)
    }
    // „Entfernen“ und „Erneut anlegen“ bleiben auch bei geändertem Ziel verfügbar (worktree-management/17).
    if (result.failure.kind === 'worktree-incomplete' && !dialogs.busy() && !isStarting())
      return showNewSession(failedStart(state, result, performance.now()))
    notices.showNotice(m().environment.pane.startFailed, result.failure.message)
  }

  /** Schnellstart für die rechte Seitenleiste. Nur bei einer Rückfrage wechselt der Hauptbereich. */
  async function startForSidebar(place: (id: SessionId, confirmed: boolean) => void): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy() || isStarting()) return
    const workspaceShown = viewTabs.frontTab?.kind === 'workspace'
    await launch(initialStart(), undefined, {
      wanted: () => true,
      place: (id) => place(id, false),
      onStarted: (id) => {
        if (view.newSessionShown) void (workspaceShown ? viewTabs.showWorkspace() : view.navigate({ type: 'leave' }))
        place(id, true)
      }
    })
  }

  /**
   * „In Minimap bestätigen“: derselbe Start noch einmal, diesmal in einem
   * Terminal im Vollbild. Claude Code fragt dort selbst, der Nutzer antwortet.
   * Los geht es, sobald das Terminal seine Größe kennt (`startInTerminal`).
   */
  function confirmNewSession(): void {
    const failed = terminals.newSession
    if (!failed?.failure || !confirmsInTerminal(failed.failure) || dialogs.busy()) return
    showConfirmInTerminal(failed.request, failed.ticket, { onStarted: failed.onStarted })
  }

  /** Derselbe Start im Terminal der App im Vollbild, wo Claude Code selbst nach der Bestätigung fragt. */
  function showConfirmInTerminal(
    request: LaunchRequest | undefined,
    ticket: SessionLink | undefined,
    { onStarted }: StartDestination = {}
  ): void {
    const now = performance.now()
    const build = steps.reach(steps.startBuild(now, request), 'started', now)
    showNewSession({
      requestId: ++requestId,
      request,
      ticket,
      ...(onStarted && { onStarted }),
      inTerminal: true,
      build
    })
  }

  let confirming: number | undefined
  /** Die Verbindung des Start-Terminals je Start (terminal/77): Sein Ende kommt als `terminal.exit` mit ihr. */
  let startConnection: { requestId: number; connection: string } | undefined
  function startInTerminal(screen: StartScreen): void {
    const state = terminals.newSession
    if (!state?.inTerminal || state.failure || confirming === state.requestId) return
    confirming = state.requestId
    if (screen.connection !== undefined) startConnection = { requestId: state.requestId, connection: screen.connection }
    void launch(state, screen).finally(() => {
      if (confirming === state.requestId) confirming = undefined
    })
  }

  /**
   * „Neue Session“ im leeren Feld (app-rahmen/38): ein Schnellstart, der die
   * Anordnung stehen lässt. Die Session kommt in das Feld, sobald sie ihre ID
   * hat; ihre Schritte setzt das Terminal dort fort. Verlangt Claude Code eine
   * Bestätigung, geht es ins Vollbild, weil es dort selbst fragt.
   */
  async function startInPane(pane: PaneId): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy() || isStarting() || startingPanes.has(pane)) return
    if (!viewPanes.arrangementPanes.some(({ id, content, locked }) => id === pane && !content && !locked)) return
    await startInto(pane)
  }

  /**
   * Eine neue Session (Schnellstart oder Dialog) in der offenen Anordnung
   * (terminal/35): Ein leeres aktives Feld nimmt sie auf, sonst entsteht neben
   * dem aktiven ein neues, leeres Feld, das den Start zeigt. Nichts verlässt
   * ein Feld, also fragt nichts. Kommt die Session nicht, geht das neue Feld
   * wieder, solange es leer ist.
   */
  function startBeside(request?: LaunchRequest, ticket?: SessionLink): Promise<void> {
    const active = view.activePane
    if (active === undefined || startingPanes.has(active)) return Promise.resolve()
    return startPlaced(
      () => {
        if (view.active?.content === undefined) return { pane: active, fresh: false }
        void view.navigate({ type: 'split', edge: viewPanes.side() })
        return { pane: view.activePane!, fresh: true }
      },
      request,
      ticket
    )
  }

  /**
   * „Neue Session“ im Fenster „Daneben“ (terminal/56): derselbe Schnellstart,
   * mit derselben Sperre ohne Claude Code, aber im neuen Feld an der Seite
   * `target` des Feldes, aus dem das Fenster kam, oder am äußeren Rand.
   */
  function startAt(target: DropTarget): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    return startPlaced(() => {
      const pane = viewPanes.splitAt(target)
      return pane === undefined ? undefined : { pane, fresh: true }
    })
  }

  /**
   * Startet im Feld, das `place` gibt: ein schon leeres oder ein neues
   * (`fresh`). Kommt die Session nicht, geht ein neues Feld wieder, solange es
   * leer ist. Ohne Feld von `place` startet nichts.
   */
  async function startPlaced(
    place: () => { pane: PaneId; fresh: boolean } | undefined,
    request?: LaunchRequest,
    ticket?: SessionLink
  ): Promise<void> {
    if (dialogs.busy()) return
    dialogs.close('app-search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const placed = place()
    if (!placed) return
    const { pane, fresh } = placed
    await startInto(pane, request, ticket)
    // Auch hinter dem Raster: Die Anordnung kann inzwischen behalten sein.
    const left = viewPanes.arrangementPanes.find(({ id }) => id === pane)
    if (fresh && left && left.content === undefined && viewPanes.arrangementPanes.length > 1)
      void view.navigate({ type: 'close', pane }, { ask: false })
  }

  /** Startet im Hintergrund; das Feld zeigt die Session, sobald sie ihre ID hat. */
  async function startInto(pane: PaneId, request?: LaunchRequest, ticket?: SessionLink): Promise<void> {
    const shownIn = (): Pane | undefined => viewPanes.arrangementPanes.find(({ id }) => id === pane)
    const origin = shownIn()
    const owner = view.restorations
    const wanted = (): boolean =>
      owner === view.restorations && !!shownIn() && sameContent(shownIn()?.content, origin?.content)
    startingPanes.add(pane)
    try {
      await launch(initialStart(request, ticket), undefined, {
        wanted,
        place: (id) => sessionPanes.replaceWithSession(pane, id)
      })
    } finally {
      startingPanes.delete(pane)
    }
  }

  const followUps = createStartFollowUps({
    terminals,
    sessionPanes,
    dialogs,
    nextRequestId: () => ++requestId,
    show: showNewSession,
    launch,
    confirm: showConfirmInTerminal,
    startNow: startNewSessionNow
  })

  /**
   * Öffnet den Dialog über dem Raster. Während eines Starts zeigt die App nur
   * diesen: Eine Eingabe ließe sich dann nicht abschicken.
   */
  function openDialog(preset?: DialogPreset): void {
    // Mit offener Anordnung bleibt sie stehen; erst der Start bekommt ein Feld daneben (terminal/35).
    // Ohne gezeigte verlässt nichts ein Feld; eine behaltene bleibt (app-rahmen/43).
    if (dialogs.busy() || dialogs.question) return
    dialogs.close('app-search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    if (!view.layout) terminals.leave()
    dialogs.show({ kind: 'new-session', preset })
  }

  function showAgent(session: Session, ticket?: SessionLink) {
    dialogs.close('new-session')
    if (ticket) linkTicket?.(ticket, session.id)
    void sessionPanes.openSession(session)
  }

  /** Startet mit der Eingabe aus dem Dialog, für ein Ticket mit `ticket`. */
  function submitDialog(request: LaunchRequest, ticket?: SessionLink): void {
    dialogs.close('new-session')
    void startNewSession(request, ticket)
  }

  /** Die Übergabe gilt erst mit der ID der gestarteten Session, auch nach einer Rückfrage. */
  function startHandoff(prompt: string, started: () => void): boolean {
    if (dialogs.busy() || dialogs.question || isStarting() || !startup.requireClaude()) return false
    const request: LaunchRequest = { folder: '', name: '', profile: 'approval', remember: false, prompt }
    void startNewSessionNow(request, undefined, {
      onStarted(id) {
        showStartedSession(id, {})
        started()
      }
    })
    return true
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    followCommands({
      // Den Schnellstart übernimmt der Schalter „Worktree“ der freien Session, wenn er gilt (worktree-management/05).
      'new-session': () => void quickStart(true),
      'new-session-dialog': () => openDialog()
    }),
    // Eine Erweiterung startet eine Session über den Ablauf „Neue Session“ (API v1, erweiterungen/09): nur der Dialog.
    api.extensionApi.onStartAsked(({ template }) =>
      openDialog({ name: template.name, prompt: template.prompt, ...templatePreset(template) })
    ),
    api.sessions.onProgress((progress) => {
      const next = progressUpdate(terminals.newSession, progress, performance.now())
      if (next) terminals.newSession = next
    }),
    // Jedes Ende ohne Schlüssel; hier zählt nur das des Start-Terminals.
    api.terminal.onExit(({ kind, connection, exit }) => {
      if (kind !== 'start' || !startConnection || startConnection.connection !== connection) return
      const current = terminals.newSession
      if (!current?.inTerminal || current.requestId !== startConnection.requestId) return
      if (exit.kind === 'host-lost' && exit.restartBlocked) blockedRequest = current.requestId
    })
  ])

  /** Vergisst die gemerkte Wahl (Ordner, Modell, Aufwand, Berechtigung); die Antwort geht unverändert durch. */
  function resetChoices(): ReturnType<typeof api.newSession.resetChoices> {
    return api.newSession.resetChoices()
  }

  return {
    ...followUps,
    startingPanes,
    startInPane,
    startForSidebar,
    startAt,
    startNewSession,
    startPrepared,
    confirmNewSession,
    startInTerminal,
    onTicketSessionStarted,
    onSessionLaunched,
    onQuickStart,
    onNativeQuickStart,
    openDialog,
    startHandoff,
    showAgent,
    submitDialog,
    resetChoices,
    follow
  }
})
