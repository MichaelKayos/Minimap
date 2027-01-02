/**
 * Phase 3 des Zusammenbaus: die Fenster mit ihrem Verzeichnis, die Agenten-API dahinter und das Öffnen von Ordnern
 * mit den Sandbox-Projekten. Ohne Fenster (`headless`) steht hier das leere Verzeichnis des Autopilots.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { lookupSession, nativeHistory, terminalHistory } from '../../sessions'
import { createImageResources } from '../../page/image-resources'
import { createSerially } from '../../../shared/util/serially'
import { pathPlatformFor } from '../../../shared/path-containment'
import { disposeAll } from '../../lifecycle'
import { worksInFolder } from '../../quit'
import { workflowConfigOf, type ReviewSources } from '../../workflow'
import type { RouteDependencies } from '../../ipc/routes/all'
import type { WindowConnection } from '../../ports/connection'
import { composeAgentApiWiring } from '../agent-api-wiring'
import { eventFeed } from '../event-feed'
import { composeEnvironmentServices } from '../environment-service-parts'
import { createFileReading, type PreviewWatch } from '../../explorer'
import type { AssistantRuntime } from '../../workflows'
import { closeNativeWindow } from '../native-lifecycle'
import { composeSandboxes } from '../sandbox-wiring'
import { createPreviewFields } from '../preview-fields'
import { createTicketCopyViews } from '../ticket-copy-views'
import { rememberOpenProjects } from '../open-projects'
import { closeBehavior } from '../window-lifecycle'
import type { Base, Start } from './base'
import type { ProviderPhase } from './providers'

interface RunningExtensions {
  running(id: string): boolean
}

export function composeWindowPhase({ parts, shell, headless, serve, late }: Start, base: Base, core: ProviderPhase) {
  const { platform, files } = parts
  const { appFiles, log, own, broadcast, profile, settings, language, prompts, programs, dialog } = base
  const { leave, quit, scopeOf, events, terminals, agentProvider, providers } = core
  const mayCloseShells = (page: WindowConnection, closing = false) =>
    closeNativeWindow(
      page,
      late.get('windows').registry,
      late.get('nativeSessions'),
      terminals,
      quit,
      dialog,
      scopeOf,
      (root) => late.get('historyGuard').closing(page, root, closing)
    )
  /** Welche Kern-Erweiterung läuft; das weiß erst, wer sie startet (`connectExtensions`). */
  let extensions: RunningExtensions = { running: () => false }
  /** Wie viele Aufträge der Workflow-Läufe unterwegs sind; vor den Routen keiner. */
  let workflowJobs = (_root?: AbsolutePath): number => 0
  /** Unabhängige und laufende Prüfungen, Gespräche und Quellen einer Rückgabe; sie entstehen mit den Routen (`connectReview`). */
  let review: ReviewSources | undefined
  /** Der Anbieter der Assistenten und die Vorschau je Fenster; ebenso erst mit den Routen. */
  let assistant: AssistantRuntime | undefined
  let previews: PreviewWatch | undefined
  // Bibliothek der Workflows, Skills und Einrichtung schreiben je Projekt nacheinander, über Fenster und CLI.
  const projectWrites = createSerially()
  // Die Dienste je Umgebung (agenten-zugriff/54); sie enden mit ihr, spätestens mit der App.
  const services = own(
    composeEnvironmentServices(
      {
        board: {
          ...{ board: core.board, boardConfig: core.boardConfig, files, appFiles, log },
          registry: {
            environmentPages: () => late.get('windows').registry.environmentPages(),
            environmentOf: (page) => late.get('windows').registry.environmentOf(page)
          },
          workflows: profile.workflows,
          costProfile: profile.costs,
          pathPlatform: pathPlatformFor(platform.id)
        },
        explorer: { files, watcher: parts.watcher, log, textSearch: parts.textSearch },
        projectKit: { files, appFiles, allowed: core.policy.setup },
        projectMap: {
          ...{ board: core.board, boardConfig: core.boardConfig, files, log, localEvents: core.localEvents },
          costProfile: profile.costs,
          sources: () => ({
            list: late.get('sessions'),
            nativeSessions: late.get('nativeSessions'),
            git: late.get('git'),
            autopilot: late.get('autopilot')
          }),
          pullRequestsOn: () => extensions.running('pull-requests'),
          since: (cursor) => core.eventJournal.since(cursor),
          trackActivity: core.runtimes.trackActivity
        },
        reviewReading: {
          ...{ board: core.board, boardConfig: core.boardConfig, files, reviewProfile: core.reviewProfile },
          reviewSources: () => review
        },
        requirementsImport: {
          ...{ board: core.board, boardConfig: core.boardConfig, files, appFiles, log },
          markdownSource: parts.workflowPorts.markdownSource,
          importPlanner: parts.workflowPorts.importPlanner,
          async worktreesOf(environment) {
            await core.board.state.worktreesLooked?.(environment)
            return late.get('git').worktrees.rootsOf(environment)
          },
          pathPlatform: pathPlatformFor(platform.id)
        },
        projectWrites,
        assistant: () => assistant,
        contributedWorkflows: core.contributions.workflowDefinitions,
        workflowRuns: (environment) => late.get('workflowRuns')(environment)
      },
      {
        openEnvironments: () => late.get('opener').openEnvironments(),
        // Die Quellen der Ereignisse: die der Erweiterungen, dann die des Kerns.
        whileOpen: (root) => disposeAll([core.contributions.environmentOpened(root), core.sources.opened(root)], log),
        extensionOn: (id, environment) => core.contributions.operations.callsOf(id, environment) !== undefined,
        pathPlatform: pathPlatformFor(platform.id),
        log
      }
    )
  )
  /** Für `minimap serve --remote` ohne `--folder`. */
  const rememberOpen = rememberOpenProjects({
    projects: profile.openProjects,
    open: () => late.get('opener').chosenEnvironments(),
    quitting: () => late.get('quitting').isQuitting()
  })
  /** Eine Umgebung ist offen, mit Fenster oder ohne: Der Status der Sessions wird gefragt, Quellen und Dienste beginnen. */
  function environmentOpened(): void {
    late.get('sessions').watchStatus()
    services.environmentOpened()
  }
  const windows = parts.windows(
    {
      // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
      host: platform.id,
      appFiles,
      bounds: profile.windows.bounds,
      language,
      dialog,
      scopeOf,
      leave,
      mayCloseShells: (page) => mayCloseShells(page, true),
      onEnvironmentOpen: (root) => {
        const opening = late.get('opener').windowOpened(root)
        return disposeAll([core.windowOpened(root), opening], log)
      },
      events,
      log,
      workAreas: () => shell.workAreas(),
      quitting: () => late.get('quitting').isQuitting(),
      // Mit Tray verbirgt Schließen das Fenster (ADR 0025, app-rahmen/79), ohne schließt es (Ticket 81).
      ...closeBehavior(core.tray, settings)
    },
    !!headless
  )
  late.bind({ windows })
  const { registry } = windows
  const images = createImageResources({
    ...{ files, registry, scopeOf },
    rootsOf: (path) => late.get('git').worktrees.rootsOf(path)
  })
  // Die Agenten-API (agenten-zugriff/08): Register der Zugriffe (17), Client-Tokens (15), Tor und Server `minimap` (14).
  // Dahinter die lokale Tür der CLI (16); `agentApi.clientTokens` nimmt die Route der Client-Tokens (15b).
  const clientTokenFile = parts.clientTokenFile(appFiles)
  // Ohne Fenster keine Tür: Der Autopilot teilt das Profil mit der App und überschriebe ihre Datei.
  const door = headless
    ? undefined
    : { host: parts.agentDoorHost(appFiles, platform.id, !shell.canShowWindows()), userData: appFiles.file() }
  const previewFields = createPreviewFields({ views: windows.views, registry, previews: () => previews })
  const agentApi = composeAgentApiWiring(
    { events, settings, files, registry, own, platform: platform.id, operations: core.contributions.operations },
    {
      during: base.mainThread.during,
      endpoint: base.mcpEndpoint,
      sessionReaders: {
        list: (root) => late.get('sessions').environmentList(root),
        onList: (root, notify) => late.get('sessions').onList(root, notify),
        overviews: () => late.get('sessions').sessionOverviews(),
        native: () => late.get('nativeSessions'),
        files,
        commands: {
          start: (...args) => late.get('sessionCommands').start(...args),
          edit: (...args) => late.get('sessionCommands').edit(...args)
        },
        register: core.sessionRegister.read,
        lookup: (root, id) =>
          lookupSession(
            core.sessionRegister.read,
            late.get('nativeSessions').overview,
            late.get('sessions'),
            root,
            id,
            (error) => log.error('sessions:list', error)
          ),
        hidden: () => late.get('sessions').hiddenSessionIds(),
        async refresh(root) {
          late.get('nativeSessions').overview.list(root)
          await late.get('sessions').environmentSessions(root)
        },
        history: (root, id, kind) =>
          kind === 'native'
            ? nativeHistory(late.get('nativeSessions'), late.get('sessions'), root, id)
            : terminalHistory(late.get('sessions'), root, id)
      },
      sessionTokens: base.sessionTokens,
      clientTokenFile,
      // Der Autopilot teilt das Profil mit der App; das Journal der Erteilungen schreibt und prüft nur sie.
      grantJournalFile: headless ? undefined : parts.grantJournalFile(appFiles),
      deviceJournal: headless ? undefined : parts.deviceJournal(appFiles, log),
      feedback: headless ? undefined : base.feedback,
      deviceFile: headless ? undefined : parts.deviceFile(appFiles),
      certificateFile: headless ? undefined : parts.certificateFile(appFiles),
      canonicalPath: (path) => parts.canonicalPath(path),
      views: windows.views,
      steering: windows.steering,
      previewFields,
      fileReading: createFileReading({
        files,
        host: platform.id,
        editor: profile.editor,
        imageNetwork: parts.imageNetwork,
        rules: (root) => settings.applied('markdownImageAccess')[root] ?? {}
      }),
      ticketCopies: createTicketCopyViews(previewFields),
      projectChecks: () => core.capabilities.get('project-checks'),
      pullTickets: () => core.capabilities.get('pull-request-tickets'),
      shownFiles: windows.shownFiles,
      core: {
        appVersion: () => appFiles.info().version,
        listPlugins: (root) => (headless ? undefined : late.get('hosted').listPlugins(root)),
        recording: base.mainThread.recording,
        windowOpen: () => windows.hasOpenWindow(),
        openEnvironments: () => late.get('opener').openEnvironments()
      },
      onWindowClosed: (listener) => core.localEvents.on('environment.closed', () => listener()),
      capture: parts.windowCapture,
      ecsModel: core.contributions.ecsModel,
      // Die Chats entstehen nach den Fenstern; gefragt werden sie erst bei einem Aufruf.
      chats: {
        rename: (...asked) => late.get('nativeSessions').overview.rename(...asked),
        // Ein Zweig braucht ein Fenster des Projekts, an das sein Worktree gebunden ist.
        branch: async (order) => (headless ? { reason: 'unavailable' } : late.get('chatBranches')(order)),
        requestPages: async (chat) => (headless ? { reason: 'unavailable' } : late.get('chatPages')(chat)),
        links: async (order) => (headless ? { reason: 'unavailable' } : late.get('chatLinks')(order)),
        wakes: () => (headless ? undefined : late.get('chatWakes'))
      },
      services,
      feed: eventFeed({
        events: core.localEvents,
        journal: core.eventJournal,
        dataFolder: files.dataFolder,
        // Nur eine laufende Erweiterung meldet sich dort an.
        running: (id) => core.contributions.operations.callsOf(id) !== undefined,
        platform: pathPlatformFor(platform.id)
      }),
      boardRoot: async (environment) =>
        (await workflowConfigOf({ boardConfig: core.boardConfig, files }, environment)).root,
      log,
      door,
      ...(serve && {
        doorChanged: (state) => serve.doorChanged(state),
        stop: (gone) => serve.stopAsked(gone),
        openWithoutWindow: (path, stillWanted, clientId) =>
          late.get('opener').openWithoutWindow(path, stillWanted, { clientId }),
        clientRevoked: (clientId) => late.get('opener').clientRevoked(clientId)
      })
    }
  )
  late.bind({ agentApi })
  parts.exposeClientTokens?.(agentApi.clientTokens)
  // Die Sandbox-Projekte (ADR 0048) und das Öffnen von Ordnern: Jedes fragt das andere.
  const { sandboxes, opener } = composeSandboxes(
    parts,
    {
      ...{ appFiles, policy: core.policy, prompts, log, dialog, windows, leave, scopeOf, broadcast },
      ...{ mayCloseShells, own },
      recents: rememberOpen.forgetting(profile.recents.environments),
      lifecycle: {
        pathPlatform: pathPlatformFor(platform.id),
        visibilityChanged: rememberOpen.changed,
        // Ihre Sessions zählen für den Kern: Er fragt ihren Status ab jetzt, nicht erst beim Beenden.
        opened: environmentOpened,
        closed: (root) => {
          services.environmentClosed()
          if (!headless) core.environmentClosed(root)
        },
        worksIn: (folder) =>
          worksInFolder(
            {
              ...{ terminals, log, contributions: core.contributions, claudeOn: core.preferences.active },
              ...{ sessions: late.get('sessions'), nativeSessions: late.get('nativeSessions') },
              workflowJobs: (root) => workflowJobs(root),
              pathPlatform: pathPlatformFor(platform.id)
            },
            folder
          )
      },
      restarting: () => late.get('hosted').restarting() || late.get('updates').restarting(),
      quitting: () => late.get('quitting').isQuitting()
    },
    () => ({
      ...{ terminals, registry, agentProvider, providers, previousWriter: core.previousWriter, locks: base.locks },
      nativeSessions: late.get('nativeSessions'),
      costBook: late.get('costs').book,
      claudeChosen: () => programs.chosen('claude') !== undefined,
      stop: late.get('actions').stop
    })
  )
  own(opener)
  late.bind({ opener })
  const diagnostics = parts.diagnostics(appFiles, log)
  // Vor `ready`; die Berichte bleiben auf dem Rechner (reliability/11).
  if (!headless) diagnostics.startCrashReports()
  /** Die Läufe sind mit den Routen da: Was schon offen ist, bekommt seine jetzt, alles Weitere beim Öffnen. */
  const connectWorkflowRuns: RouteDependencies['connectWorkflowRuns'] = (runs) => {
    workflowJobs = runs.jobs
    late.bind({ workflowRuns: runs.create })
    services.environmentOpened()
  }
  return {
    ...{ windows, registry, services, projectWrites, connectWorkflowRuns, images, agentApi },
    ...{ previewFields, sandboxes, opener, diagnostics },
    workflowJobs: () => workflowJobs(),
    connectExtensions: (running: RunningExtensions) => void (extensions = running),
    connectReview: (sources: ReviewSources) => void (review = sources),
    connectAssistant: (runtime: AssistantRuntime) => void (assistant = runtime),
    connectPreviews: (watch: PreviewWatch) => void (previews = watch)
  }
}

export type WindowPhase = ReturnType<typeof composeWindowPhase>
