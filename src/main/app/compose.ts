/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien, Wächter,
 * CLI, PTY, App-Daten, Fenster, Menüs, Aufzeichnung) und der Hülle (`ports/app-shell.ts`) entsteht
 * der Hauptprozess. `compose` importiert keinen Adapter (architecture/92): Die echten
 * Bausteine baut `app/host-parts.ts`; `main/index.ts` nimmt sie, der E2E-Einstieg
 * ersetzt einzelne davon, der Unit-Test alle. Kein anderes Modul holt sich ein
 * fertiges Plattform-Objekt.
 *
 * Was der Zusammenbau anmeldet, gibt er beim Abbau wieder frei (architecture/64):
 * Routen, Ereignisse der Hülle, Rechte und die eigenen Zuhörer, dazu die
 * Zuhörer des Menüs, die Zeitgeber der Sessions und den PTY-Helfer (architecture/81).
 * Alles steht in einer Liste (`lifecycle.ts`, architecture/89); das Beenden der App
 * leitet seine Schritte daraus ab und endet mit dem Abbau.
 */
import { createAppFiles, type SystemHost } from '../host'
import {
  createExplorerWatch,
  createFileSearch,
  createTextSearch,
  createPreviewWatch,
  writeMarkdownDraft,
  guardPreviewFrames
} from '../explorer'
import { createBranchWatch, createCheckoutWatch } from '../git'
import { worktreeParts } from './worktree-parts'
import { createReviewBoard, wireReviews } from './wire-reviews'
import { createLanguage } from '../i18n'
import type { AppCommands } from '../ports/menu-host'
import { createQuit, runningShells } from '../quit'
import { createSessions, sessionActions } from '../sessions'
import { composeContributions } from './contribution-parts'
import { createSettings } from '../settings'
import { createTerminals } from '../terminal'
import { composeMcpEndpoint } from './mcp-endpoint-parts'
import { messages } from '../../shared/i18n/current'
import * as chats from './native-lifecycle'
import { composeProviders, automaticTurns, composeStartupStatus, registeredChat } from './provider-registry'
import { pathPlatformFor } from '../../shared/path-containment'
import { createLayoutStore, createLeave, createWorkspaceLibrary } from '../windows'
import type { AppShell, AppShellEvents } from '../ports/app-shell'
import { createEnvironmentOpener } from '../environment'
import { broadcaster } from '../page/publish'
import { ownTerminalDrain, quitWaitMs, terminalDrain } from './quit-drain'
import { nothingToAsk, quitFlow, quitTimeouts } from './quit-flow'
import { createLifecycle } from './lifecycle'
import { closeBehavior, quitsWhenAllClosed, showOnActivate } from './window-lifecycle'
import { logUncaught, createStartReport, processLog, processStartClock } from '../diagnostics'
import { failStart, type StartFailure } from './start-failure'
import { createRouter } from '../ipc/router'
import { withWorkflowActors } from './workflow-actors'
import { routeAll, type RouteDependencies } from '../ipc/routes/all'
import { autopilotWiring } from './autopilot-parts'
import { fromAppWindow, type AppIpcEvent } from '../ipc/sender'
import { detailOf, showNotice } from '../page/window-notice'
import type { Disposable } from '../ports/disposable'
import type { WindowConnection } from '../ports/connection'
import { createAppStudio } from './studio-parts'
import { createConnectionScopes } from '../page/connection-scope'
import { createEvents } from '../page/event-sink'
import { createImageResources } from '../page/image-resources'
import { handleSchemes, schemeParts } from './scheme-parts'
import { extensionHostParts } from './extension-host-parts'
import { environmentEventSources } from './event-sources'
import { guardEveryPage } from '../page/page-guards'
import { followWorkflow } from '../workflow'
import type { AppParts } from './app-parts'
export type { AppParts } from './app-parts'

/** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
const APP_USER_MODEL_ID = 'io.github.michaelkayos.minimap'

/**
 * Baut den Hauptprozess und startet ihn, sobald die Hülle bereit ist. Einmal je
 * Prozess; der Abbau gibt frei, was der Zusammenbau angemeldet hat.
 */
export function compose(parts: AppParts, shell: AppShell<AppIpcEvent>): Disposable {
  // Vor jedem Fenster und vor allem Weiteren, wie vorher in index.ts.
  if (parts.platform.id === 'win32') shell.setAppUserModelId(APP_USER_MODEL_ID)
  // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
  // dieselben Sessions doppelt. Der zweite Start endet sofort.
  if (!shell.requestSingleInstance()) {
    shell.exit(0)
    return { dispose() {} }
  }
  const failure: StartFailure = {}
  try {
    return build(parts, shell, failure)
  } catch (error) {
    failStart(error, failure, shell)
    return failure.lifecycle ?? { dispose() {} }
  }
}

/** Der Zusammenbau nach der Instanz; ein Fehler darin endet in `failStart`. */
function build(parts: AppParts, shell: AppShell<AppIpcEvent>, failure: StartFailure): Disposable {
  const { platform, files, watcher, gitFiles, gitCli, setupShell, logged, startClock = processStartClock } = parts
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  // Vor dem Protokoll: Die Ordner der App kennt sonst nur die Hülle.
  const appFiles = createAppFiles(shell.info())
  // Das eine Protokoll des Prozesses; jeder Teil bekommt es von hier (architecture/80). Jede Zeile auch auf
  // stdout, mit der Kennung der Anfrage, die der Router vergibt; Stufe und Befunde aus dem Katalog (architecture/120).
  const { log, requests } = processLog(appFiles.logFolder(), parts.env, { ...appFiles.info(), platform: platform.id })
  failure.log = log
  // Die eine Liste der Ressourcen: Abbau und Beenden entstehen daraus (architecture/89).
  const lifecycle = createLifecycle(log)
  failure.lifecycle = lifecycle
  const { own } = lifecycle
  /** Die Ereignisse der Hülle, so angemeldet, dass der Abbau sie wieder abmeldet. */
  const on = <E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): void =>
    void own(shell.on(event, listener))
  own(logUncaught(process, log))
  // Angemeldet vor den Bereichen der Fenster: Die Liste endet rückwärts, die Terminals darin enden so vor dem Port.
  // Der Abbau beendet jedes Terminal (und unter Windows den Helfer).
  // Der MCP-Endpunkt (mcp-server/03), ab Werk aus; jede PTY und jeder Agent bekommt MINIMAP_MCP_TOKEN und _PORT (Q9).
  const { mcpEndpoint, pty } = composeMcpEndpoint(parts, { appFiles, log, own }, () => ({ settings, broadcast }))
  const loggedParts = logged(log, mcpEndpoint.environment)
  const { dialog, shell: systemShell, clipboard } = loggedParts
  failure.report = (reason) =>
    dialog.fatal(messages().dialogs.appStart.failed, messages().dialogs.appStart.detail(reason, appFiles.logFolder()))
  const appData = parts.appData(appFiles.file, log)
  // Die Beiträge der Erweiterungen zu Beenden, Hintergrund, Sessions, offenen Ordnern und Tray: Der Zusammenbau
  // fragt nur diesen Behälter (erweiterungen/05). Die Haupt-Teile melden sich mit ihren Routen an.
  // Dazu der Tray der App (ADR 0025), dem Erweiterungen Abschnitte zuliefern.
  const { contributions, tray, environmentOpened } = composeContributions(
    log,
    parts.appTray,
    { windows: () => windows, quitting: () => quitting, autopilot: () => autopilot, folders: () => hostProcess },
    (entry, value) => broadcast(entry, value)
  )
  const { preferences, providers, agentProvider, nativeProvider, previousWriter, ownership, session, policy } =
    composeProviders(
      parts,
      loggedParts,
      { appData, appFiles, own },
      () => settings,
      () => claudeStatus.status(),
      // Den MCP-Server `minimap-interactions` bereitet die Erweiterung Interaktionsseiten vor; ohne sie keiner.
      { environment: mcpEndpoint.environment, interactions: { prepare: contributions.interactionLaunch } }
    )
  const { cli, data: claudeData, attach } = session
  // Die Bereiche der Verbindungen: Tabelle und Protokoll leben in diesem Objekt (architecture/84, 112);
  // jeder Bereich ist ein Kind der Liste und endet spätestens mit ihr (architecture/99).
  const scopes = createConnectionScopes(log.error, lifecycle)
  const { scopeOf } = scopes
  // Die Ereignisse des Katalogs (erweiterungen/14, ADR 0027): ein Sink je Start, erster Ausgang die Abos der Verbindungen.
  // Das Journal (erweiterungen/15) ist ein weiterer Ausgang des Sinks; es schreibt unter `userData/events`.
  const eventJournal = own(parts.eventJournal(appFiles.file('events'), log.error))
  const { events, ownEvents, liveEvents } = createEvents(scopeOf, log.error, eventJournal)
  // Sessions und Fenster entstehen weiter unten; die Quellen fragen sie erst beim Öffnen (design-studio/11).
  const later = () => ({ sessions, registry })
  const studio = createAppStudio({ own, parts, appFiles, files, watcher, log, appData, scopeOf, platform, cli }, later)
  const { browser, studioTool, guests } = studio
  const isGuest = (page: Pick<WindowConnection, 'pageId'>) => browser.isGuest(page) || contributions.isGuest(page)
  // Die Terminals und der Zugang zu den Sessions: ein Zustand für alle Fenster (sessions/48).
  const terminals = createTerminals({
    ownership,
    attachSession: attach,
    pty,
    log,
    scopeOf,
    // Erst bei einem Start oder Anhängen gefragt; die Worktrees entstehen weiter unten.
    worktreeRootsOf: (environmentPath) => worktrees.rootsOf(environmentPath),
    events
  })
  const startReport = createStartReport(log, startClock)
  // Was die Rückfragen und das Board sich merken, gehört zu dieser einen Instanz (architecture/94).
  const leave = createLeave((root, { path, revision }) => {
    writeMarkdownDraft(appData, root, { path, expected: revision, draft: null })
  })
  const quit = createQuit(leave)
  // Die aktiven Worktrees entstehen weiter unten. Das Board fragt sie erst beim Lesen ab.
  const board = createReviewBoard(parts, { appData, scopeOf, log }, (path) => worktrees.viewsOf(path))
  // Dateien, Tickets und Sessions je offener Umgebung melden ihre Ereignisse aus dem Kern (erweiterungen/20).
  const sources = own(environmentEventSources({ watcher, files, appData, events, board, log }, () => sessions))

  // Was der Hauptprozess hält, entsteht hier und wird weitergereicht (architecture/65).
  const system: SystemHost = { dialog, shell: systemShell, clipboard }
  // Die Tickets der HTML-Vorschau: Die Vorschau stellt sie aus, das Schema löst sie ein, der Wächter prüft sie.
  // Der Lader der Nutzer-Erweiterungen (erweiterungen/10): Die Route liest die Orte, das Schema liefert ihre Bündel.
  const { previewTickets, userExtensions } = schemeParts(files, appFiles, appData, parts)
  // Die Fenster entstehen erst nach der Sprache; gemeldet wird eine Einstellung nur, wenn es sie gibt.
  const settings = createSettings({ appData, broadcast: (entry, value) => broadcast(entry, value), log })
  const language = createLanguage(settings, () => shell.preferredLanguages(), parts.fixedLanguage)
  // Erst beim Schließen oder Wechseln gelesen; `registry` steht dann längst (terminal/44).
  const mayCloseShells = (page: WindowConnection, closing = false) =>
    chats.closeNativeWindow(page, registry, nativeSessions, terminals, quit, dialog, scopeOf, (root) =>
      historyGuard.closing(page, root, closing)
    )
  const windows = parts.windows({
    // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
    host: platform.id,
    appFiles,
    appData,
    language,
    dialog,
    scopeOf,
    leave,
    mayCloseShells: (page) => mayCloseShells(page, true),
    onEnvironmentOpen: (root) => sources.opened(root, environmentOpened(root)),
    events,
    log,
    workAreas: () => shell.workAreas(),
    // Erst beim Schließen eines Fensters gefragt; der Ablauf steht weiter unten.
    quitting: () => quitting.isQuitting(),
    // Mit Tray verbirgt Schließen das Fenster (ADR 0025, app-rahmen/79), ohne schließt es (Ticket 81).
    ...closeBehavior(tray, settings)
  })
  const registry = windows.registry
  const images = createImageResources({ files, registry, scopeOf, rootsOf: (path) => worktrees.rootsOf(path) })
  const broadcast = broadcaster(() => registry.pages())
  const opener = createEnvironmentOpener({
    appData,
    dialog,
    registry,
    windows: { show: windows.showEnvironmentWindow, showRecent: windows.updateStartWindow },
    mayCloseShells
  })
  const diagnostics = parts.diagnostics(appFiles, log)
  // Vor `ready`; die Berichte bleiben auf dem Rechner (reliability/11).
  diagnostics.startCrashReports()

  // Die Worktrees der Umgebungen (worktree-management/08): Ihre Ordner gehören zur Zuordnung der Sessions.
  // Dazu die Zustimmung zu Befehlen aus dem Repo und die Vorbereitung neuer Worktrees (`worktree-parts.ts`).
  const { worktrees, setupApprovals, preparation } = worktreeParts(
    { platform, files, watcher, gitCli, gitFiles, setupShell, appData, log, previousWriter },
    () => {
      images.rootsChanged()
      sessions.schedulePush()
    }
  )
  own(preparation)
  // Ändern sich die Worktrees einer Umgebung, liest ihr Board neu und beobachtet deren Ticket-Ordner.
  own(worktrees.onViewsChanged((environmentPath) => board.watch.worktreesChanged(environmentPath)))
  const sessions = createSessions({
    enabled: () => providers.agents().some(({ id }) => preferences.active(id)),
    platform,
    cli,
    data: claudeData,
    appData,
    registry,
    isAttached: terminals.isAttached,
    onAttachmentsChanged: terminals.onAttachmentsChanged,
    sessionCleared: terminals.clearedTerminal,
    events,
    isStopping: terminals.isStopping,
    recentEnvironments: opener.recentEnvironments,
    pluginSessions: contributions.ownSessions,
    nativeClaudeIds: () => nativeSessions.claudeIds(),
    worktreeRootsOf: worktrees.rootsOf,
    removedWorktreesOf: worktrees.removedOf,
    sessionCwdsChanged: worktrees.sessionsChanged,
    onFocus: (listener) => shell.on('browser-window-focus', listener),
    log
  })
  own(sessions)
  // Die Bündel für Fortsetzen, Beenden, Umbenennen und Archivieren baut das Modul Sessions.
  const actions = sessionActions(sessions, {
    platform,
    cli,
    data: claudeData,
    files,
    dialog,
    scopeOf,
    terminals,
    worktrees,
    wake: studioTool.wake,
    directTerminalOf: session.directTerminalOf
  })
  const nativeFolders = chats.nativeFoldersFor(pathPlatformFor(platform.id), worktrees, gitFiles, sessions, terminals)
  const chat = registeredChat(providers, nativeProvider.id, policy.allows)
  const nativeSessions = own(chats.nativeRegistry(chat, appData, nativeFolders, files, ownership, parts.native))
  // Der Start ohne Klick (always-on-agents/03) und die Wächter des Autopilots, einer je offenem Ordner (04).
  const { autopilot } = own(
    autopilotWiring(
      {
        platform,
        cli,
        ...automaticTurns(providers, policy, ownership, own),
        data: claudeData,
        files,
        terminals,
        appData,
        appFiles,
        registry,
        scopeOf,
        log,
        terminalAllowed: policy.automation,
        nativeFolders,
        changed: tray.refresh
      },
      { board, sessions, nativeSessions, worktrees: { ...worktrees, prepare: preparation.prepare } },
      parts.exposeUnattendedStart
    )
  )

  const historyGuard = chats.nativeHistoryGuard(nativeSessions, registry, dialog)
  const preview = own(chats.nativePreview(parts, appData, scopeOf, log, pty, nativeFolders, guests))

  // Anbieter werden im Hintergrund geprüft; kein Fenster wartet darauf (app-rahmen/32, gemini-integration/02).
  const startupStatus = composeStartupStatus({ platform, cli, log, providers, broadcast })
  const { claudeReady, claudeStatus, providersStatus } = startupStatus

  /** Alle Anfragen der Oberfläche laufen über den Vertrag (`shared/contract`). */
  const failedNotice = (sender: AppIpcEvent['sender'], error: unknown) =>
    showNotice(dialog, sender, { message: messages().failures.router.messageFailed, detail: detailOf(error) })
  const router = createRouter(shell.ipc, fromAppWindow(windows), log.error, failedNotice, requests.run)

  // Der Erweiterungs-Host-Prozess (erweiterungen/12): Kern und Host mit demselben Build; er startet nach den Routen.
  const needs = { router, scopes, userExtensions, settings, liveEvents, events, broadcast, log, appFiles, appData }
  const hostOptions = { platform, language, parts: parts.extensionHost, quit: () => quitting, mcpEndpoint, registry }
  const hostProcess = own(extensionHostParts({ ...needs, ...hostOptions }))

  /** Das Menü der App; es entsteht erst nach den Routen, darum fragt `app.runCommand` es erst beim Aufruf. */
  let appMenu: AppCommands | undefined

  function handleRequests(): void {
    const checkouts = createCheckoutWatch()
    const dependencies: RouteDependencies = {
      automaticReview: own(wireReviews({ board, appData, worktrees, nativeSessions, files, registry, log })),
      imageNetwork: parts.imageNetwork,
      platform,
      cli,
      directTerminalFor: session.directTerminalFor,
      claudeStatus,
      providersStatus,
      data: claudeData,
      sessionIdOf: sessions.sessionIdOfAttachId,
      pty,
      terminals,
      sessions: actions,
      nativeSessions,
      preview,
      extensions: parts.native.extensions,
      providers,
      preferences,
      policy,
      ownership,
      windows: {
        showStartPage: windows.showStartWindow,
        showMenu: (page, point) => parts.menus.popupAppMenu(page, point)
      },
      commands: { run: (page, id) => appMenu?.run(page, id), recording: () => appMenu?.recording() ?? false },
      gitFiles,
      gitCli,
      worktrees: { ...worktrees, prepare: preparation.prepare, expectsSetup: preparation.expectsSetup },
      setupApprovals,
      files,
      watcher,
      board,
      leave,
      quit,
      registry,
      scopes,
      explorers: createExplorerWatch({ files, watcher, scopeOf, log }),
      liveEvents,
      eventJournal,
      ownEvents,
      userExtensions,
      ...hostProcess.routes,
      images,
      previews: createPreviewWatch({ files, images, scopeOf, log, tickets: previewTickets }),
      searches: createFileSearch(),
      agentProvider,
      assistantProvider: agentProvider.turns
        ? { ...agentProvider, turns: policy.turns(agentProvider.turns) }
        : agentProvider,
      workflowCipher: parts.workflowCipher,
      texts: createTextSearch(parts.textSearch),
      branches: createBranchWatch(checkouts),
      checkouts,
      system,
      menus: parts.menus,
      appData,
      appFiles,
      list: sessions,
      opener,
      language,
      claudeReady,
      settings,
      mcpEndpoint,
      layouts: createLayoutStore(appData, log),
      workspaceLibrary: createWorkspaceLibrary(appData, log),
      log,
      startReport,
      tray,
      autopilot,
      ports: parts.pluginPorts,
      contributions,
      ...studio
    }
    own(routeAll(router, withWorkflowActors(dependencies, setupShell, gitFiles, parts.workflowHttp)))
    hostProcess.start()
  }

  shell.useDarkTheme()

  // Was eine Seite belegt, endet mit ihr: siehe `page/connection-scope.ts`.
  own(scopes.track(shell))
  // Kein Weg weg von der App, kein neues Fenster, kein `webview`: für jede Seite an einer Stelle (security/07).
  // Gäste des Studios und der Erweiterungen (Interaktionsseiten) sind ausgenommen: Ihre Policy setzt ihr Host (S9).
  own(guardEveryPage(shell, isGuest))
  // Die Rahmen der HTML-Vorschau kommen nur zu einem gültigen Ticket; ein Link wird zur Anfrage (html-vorschau 4.3).
  own(guardPreviewFrames(shell, { tickets: previewTickets, log, isGuest }))
  // Beim Beenden: Terminals trennen, währenddessen die Aufzeichnung speichern,
  // dann höchstens `quitWaitMs` auf die Terminals warten.
  const drain = terminalDrain({
    pty,
    detachAll: terminals.detachAllTerminals,
    pendingExits: terminals.pendingTerminalExits,
    waitMs: quitWaitMs(platform.id)
  })
  ownTerminalDrain(own, drain, [{ name: 'diagnostics.stop', shutdown: diagnostics.finishDiagnostics }])
  // Ein Ablauf für das Beenden: Rückfrage, Schritte aus der Liste, genau ein app.quit() (reliability/08).
  const quitting = quitFlow(
    { on, quit: shell.quit.bind(shell) },
    {
      ask: () =>
        historyGuard.ask(
          quit.mayQuit({
            ...actions.stop,
            openSessions: sessions.openWindowSessions,
            runningShells: () => runningShells(terminals),
            runningNative: nativeSessions.runningCount,
            runningWork: contributions.runningWork,
            dialog,
            windows: registry,
            log
          })
        ),
      quiet: nothingToAsk({ registry, terminals, contributions, nativeSessions }),
      steps: lifecycle.quitSteps,
      log,
      ...quitTimeouts
    }
  )

  // Ein zweiter Start holt das vorhandene Fenster nach vorn (F-2), nicht während des Beendens.
  on('second-instance', () => {
    if (shell.isReady() && !quitting.isQuitting()) windows.bringAppToFront()
  })

  shell
    .whenReady()
    .then(() => {
      // Abgebaut, bevor die Hülle bereit war: nichts mehr anmelden.
      if (!lifecycle.alive) return
      startReport.ready()
      // Die Seite bekommt kein Recht, sie zeigt nur eigene Seiten. Auch Zwischenablage
      // und Links laufen über den Vertrag, nicht über `navigator.clipboard`.
      own(shell.restrictPermissions(() => false))
      // Vor dem ersten Fenster: Getrennte Schemata für HTML-Rahmen, Bilder und Bündel der Nutzer-Erweiterungen.
      handleSchemes(own, shell, { files, previewTickets, images, userExtensions })
      language.useChosenLanguage()
      // Unter Windows steht der Helfer für alle Terminals bereit, bevor das erste anhängt.
      pty.warmUp()
      handleRequests()
      // Änderungen an workflow.json und Vorlagen gehen an alle Fenster (reliability/10).
      own(followWorkflow({ files, board, appData, appFiles, log }))
      appMenu = own(
        parts.menu({
          menus: parts.menus,
          shell,
          platform,
          appFiles,
          settings,
          opener,
          broadcast,
          diagnostics,
          host: system,
          windows,
          registry,
          language,
          claudeReady,
          log,
          restartWithoutExtensions: () => hostProcess.host.restart(true)
        })
      )
      // Der eine Tray der App (ADR 0025), solange sie läuft.
      own(tray.start())
      windows.showStartWindow()
      startReport.window(registry.startPage()?.pageId)
      // Nach dem ersten Fenster: Es lädt seine Projekte, während die Anbieter antworten.
      startupStatus.start()
      // Erst nach „bereit“: Wer die App über das Dock aktiviert (macOS), bekommt die Startseite
      // oder, sind alle Fenster verborgen, das zuletzt benutzte (app-rahmen/79).
      on('activate', () => {
        if (!quitting.isQuitting()) showOnActivate(windows, registry.pages().length)
      })
    })
    .catch((error: unknown) => failStart(error, failure, shell))

  // Mit bestätigter Hintergrundzustellung bleibt die App im Statusbereich, auf macOS sonst im Dock.
  // Verbirgt Schließen, hält der Tray die App: Alle Fenster zu ist dann nur nach einem Absturz.
  on('window-all-closed', () => {
    const quitNow = !contributions.keepsAlive() && quitsWhenAllClosed(platform.id, windows.hidesOnClose())
    historyGuard.lastWindowClosed(quitNow ? quitting.request : undefined)
  })
  return lifecycle
}
