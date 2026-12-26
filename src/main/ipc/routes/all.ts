/**
 * Alle Routen der App an einer Stelle. Je Bereich prüft `router.area` beim Übersetzen, dass jeder Eintrag einen
 * Handler hat; dass jeder Bereich hier aufgerufen wird, prüft der Test `coverage.test.ts`. Was der Zusammenbau den
 * Routen gibt, steht in `route-dependencies.ts`.
 */
import { pathPlatformFor } from '../../../shared/path-containment'
import type { RouteDependencies } from './route-dependencies'
import type { GitFiles } from '../../ports/git-files'
import type { TracePorts } from '../../diagnostics'
import { reviewTreesOf } from '../../workflow'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { createWhiteboardFiles } from '../../whiteboards'
import { routeApp } from './app'
import { routeWorkflowAssistant } from './workflow-assistant'
import { assistantsOf } from './assistants'
import { prAutomation } from './pr-automation'
import { routeAutopilot } from './autopilot'
import { routeProjectMap } from './project-map'
import { routeClipboard } from './clipboard'
import { costRequestsOf, machineLabelsOf } from './cost-requests-parts'
import { routeCosts } from './costs'
import { disposeAll } from '../../lifecycle'
import { mainPlugins } from '../plugins'
import { pluginEventCatalog } from '../plugins/plugin-events'
import { switchMainPlugins } from '../plugins/switch'
import { createSwitchOff } from '../plugins/switch-off'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { worktreeHoldChecks } from './worktree-holds'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { chatWorktrees } from '../../remote-control'
import { chatTerminal } from './handoff-terminal'
import { routeNative } from './native'
import { scheduledChecks } from './native-automation'
import { routePreview } from './preview'
import { routeImports } from './outside-import'
import { routeProviderSection } from './provider-routes-parts'
import { routeRecent } from './recent'
import { routeReleases } from './releases'
import { setTimeout as delay } from 'node:timers/promises'
import { routeWorkContextAreas } from './work-context-areas'
import { routeSearch } from './search'
import { routeSessions } from './sessions'
import { routeAgentDoor } from './agent-door'
import { routeAgentAccess } from './agent-access'
import { routeMinimapAgents } from './minimap-agents'
import { routeAutopilotProposals } from './autopilot-proposals'
import { routeClientTokens } from './client-tokens'
import { routeSettings } from './settings'
import { routeMcpEndpoint } from './mcp-endpoint'
import { routeEnvironmentFile } from './environment-file'
import { routeWhiteboards } from './whiteboards'
import { routeMcpProject } from './mcp-project'
import { routeSandbox } from './sandbox'
import { routeSetup } from './setup'
import { routeBrowser } from './browser'
import { routeShell } from './shell'
import { routeTerminal } from './terminal'
import { routeWorkflow } from './workflow'
import { routeWorkflowRuns } from './workflow-runs'
import { routeWorkflows } from './workflows'
import { createInterceptors } from '../../workflows'
import { createSerially } from '../../../shared/util/serially'
import { routeWorkflowImport } from './workflow-import'
import { setupPolicy } from './setup-policy'
import { routeEvents } from './events'
import { connectExtensionEvents, extensionEventsOf, routeExtensionEvents } from './extension-events'
import { routeExtensionApi } from './extension-api'
import { routePrompts } from './prompts'
import { routeCliCalls } from './cli-calls'
import { routeTemplateVariables } from './template-variables'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { extensionApiParts } from './extension-api-parts'
import { routeUserExtensions } from './user-extensions'
import { routeExtensionHost } from './extension-host'
import type { EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'

export type { RouteDependencies } from './route-dependencies'

function sessionRouteParts(
  parts: RouteDependencies,
  setupAllowed: ReturnType<typeof setupPolicy>
): NewSessionRouteDependencies {
  return {
    ...parts,
    holdBackground: parts.list?.holdBackground,
    chatAllowed: setupAllowed,
    terminalAllowed: parts.policy?.terminal
  }
}
/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (architecture/64). */
export function routeAll(
  router: AppRouter,
  parts: RouteDependencies,
  traces: TracePorts,
  gitMain: Parameters<typeof mainPlugins>[1]
): Disposable {
  const { platform, claudeStatus, data, pty, terminals, sessions } = parts
  const { files, watcher, registry, system, reviewProfile, appFiles, list, log, scopes } = parts
  const { scopeOf } = scopes
  const setupAllowed = setupPolicy(parts)
  const checkout = { nativeSessions: parts.nativeSessions }
  const newSessionParts = sessionRouteParts(parts, setupAllowed)
  const shellParts = {
    platform,
    terminals,
    registry,
    files,
    scopeOf,
    worktrees: parts.worktrees,
    direct: { ...parts, ...checkout },
    pathPlatform: pathPlatformFor(platform.id)
  }
  const jobs = scheduledChecks(parts)
  // Was Worktrees hält, mit einer laufenden Vorbereitung: für die Erweiterungen Git und Worktrees (architecture/130).
  const worktreeHolds = worktreeHoldChecks({
    prepareAgain: parts.worktrees.prepareAgain,
    sessions: list,
    terminals,
    stop: sessions.stop
  })
  // Was die Kern-Erweiterungen aus dem Zusammenbau bekommen; fehlt eine, bleibt der Rest unberührt. Die Routen von
  // Git meldet die feste Erweiterung Git an (architecture/130).
  // Inbox und Worktrees brauchen nur Dateifakten. Index und Schreibzugänge
  // bleiben bei der festen Git-Erweiterung.
  const gitFiles: Pick<GitFiles, 'kind' | 'readText'> = {
    kind: (path) => parts.gitFiles.kind(path),
    readText: (path) => parts.gitFiles.readText(path)
  }
  // Der Dienst der Assistenten (erweiterungen/31): für den Workflow-Assistenten und die Assistenten des Studios.
  const assistants = assistantsOf(parts)
  // Umbenennen in den Kosten gilt so gleich für die Ansprüche auf Pull Requests (workflows/85).
  const machine = machineLabelsOf(parts)
  const pluginParts = {
    ...parts,
    gitFiles,
    worktreeHolds,
    setupAllowed,
    machine,
    assistants: { ...assistants, providers: parts.providers, policy: parts.policy, accounts: parts.unattendedAccount }
  }
  // Der Katalog eigener Ereignisse der Erweiterungen: Senden und Nachlesen (erweiterungen/16).
  const extensionEvents = extensionEventsOf(parts, registry)
  // Vor dem Abschalten einer Kern-Erweiterung: Felder aller Fenster, dann ihre laufende Arbeit (erweiterungen/08).
  const switchOff = createSwitchOff({ ...parts, dialog: system.dialog })
  // Die Eingreifer vor Lauf und Aufgabe (architecture/136): erst die Kern-Erweiterungen, dann die Nutzer-Erweiterungen
  // im Erweiterungs-Host.
  const { contributions, capabilities, settings, coreApi, extensionHost } = parts
  const interceptors = createInterceptors(() => extensionHost.interceptors?.() ?? [], extensionHost.checksReady)
  // Was zum Katalog zur Laufzeit gehört: nichts einer abgeschalteten Erweiterung (architecture/123, erweiterungen/16).
  const accepted = (event: CoreEvent) => extensionEvents.accepts(event) && pluginEvents.accepts(event)
  // Nachlesen wie eine Verbindung (architecture/124, 129); erst nach dem Zusammenbau gerufen, wenn der Katalog steht.
  const since = (cursor: EventId | undefined, keep = (_event: CoreEvent) => true) =>
    Promise.resolve().then(() => parts.eventJournal.since(cursor, (event) => accepted(event) && keep(event)))
  // Die Routen der Kern-Erweiterungen, je eine in ihrem Bereich (erweiterungen/03), mit dem Schalter der Liste (07).
  const plugins = switchMainPlugins(mainPlugins(traces, gitMain), router, pluginParts, log, {
    contributions,
    capabilities,
    operations: contributions?.operations,
    settings,
    coreApi,
    interceptors,
    trackActivity: parts.trackActivity,
    events: parts.ownEvents,
    ...(parts.localEvents && { feed: { on: parts.localEvents.on, since } })
  })
  // Ereignisse der Kern-Erweiterungen gehören zum Katalog, solange sie laufen (architecture/123).
  const pluginEvents = pluginEventCatalog(plugins.running)
  // `events_since` für Agenten liest mit demselben Katalog (architecture/126).
  connectExtensionEvents(parts, accepted)
  // Auslöser und Warteknoten der Workflows hören auf den Strom und lesen nach wie eine Verbindung (architecture/129).
  const feed = parts.localEvents && { every: parts.localEvents.every, since, accepts: accepted }
  const runRoutes = routeWorkflowRuns(router, { ...parts, feed, interceptors })
  // Bibliothek und Einrichtung schreiben Skill-Ordner in einer Warteschlange je Projekt.
  const projectWrites = createSerially()
  // Die Wege bekommen nur die Texte aus dem einen Dienst der Prompttexte (cli-aufrufe/22).
  const promptText: PromptTextOf = (id) => parts.prompts.filled(id)
  return disposeAll(
    [
      plugins,
      routeApp(router, { ...parts, claude: claudeStatus, shell: system.shell, switchOff, plugins }),
      routeProjectMap(router, { ...parts, since }, plugins.running),
      routeClipboard(router, system.clipboard, registry, log),
      routeCosts(router, costRequestsOf(parts, machine), parts.registry),
      routeEnvironments(router, parts.opener, log),
      routeEvents(router, parts.liveEvents, parts.eventJournal, {
        environmentOf: (sender) => registry.environmentOf(sender)?.path,
        accepts: accepted,
        refusal: pluginEvents.refusal
      }),
      routeExtensionEvents(router, extensionEvents),
      // Die API v1 der Erweiterungen, für Fenster und Erweiterungs-Host (erweiterungen/09).
      routeExtensionApi(router, extensionApiParts(parts)),
      routeUserExtensions(router, parts.userExtensions, registry, parts.extensionHost),
      // Die Prompttexte (cli-aufrufe/15); der Dienst entsteht im Zusammenbau, die Wege nehmen ihn von dort (17).
      routePrompts(router, parts.prompts, registry),
      routeCliCalls(router, parts.callOverrides, registry, {
        lookup: parts.programs,
        dialog: system.dialog,
        scopeOf
      }),
      // Die Beispielwerte im Katalog der Vorlagenvariablen (cli-aufrufe/38).
      routeTemplateVariables(router, parts.gitCli, registry, pathPlatformFor(platform.id)),
      routeExtensionHost(router, parts.extensionHost),
      jobs,
      routeNative(
        router,
        parts.nativeSessions,
        registry,
        scopeOf,
        chatTerminal(newSessionParts, shellParts),
        jobs,
        parts.preview,
        parts.extensions,
        {
          clock: { now: Date.now, wait: (ms) => delay(ms) },
          profile: appFiles.file('remote-control'),
          autoStart: settings.get('remoteControlAutoStart'),
          pathPlatform: pathPlatformFor(platform.id),
          registry,
          recentEnvironments: parts.opener.recentEnvironments,
          openProject: (path) => parts.opener.openRecentEnvironment(path, null),
          list,
          terminals,
          permitted: parts.policy?.terminal ?? (() => false),
          start: {
            account: parts.unattendedAccount.of,
            worktrees: chatWorktrees(newSessionParts, {
              ...worktreeHolds,
              needsApproval: parts.worktrees.needsApproval,
              details: parts.worktrees.details
            })
          },
          pulls: () => parts.capabilities?.get('pull-request-view'),
          pullSessions: () => parts.capabilities?.get('pull-request-sessions'),
          pullHandover: () => parts.capabilities?.get('pull-request-handover'),
          inboxChats: () => parts.capabilities?.get('inbox-chats'),
          agentProfiles: () => parts.capabilities?.get('agent-profiles'),
          promptText,
          files,
          publish: parts.ideaPublish,
          branches: parts.handedPulls,
          log,
          host: parts.remote
        },
        parts.agentAccess?.glance,
        promptText,
        // Erst beim Versand: Die Route meldet sich auch ohne Bestand der Arbeitsstände an.
        { prepare: (item, draft) => parts.workContexts.gate.prepare(item, draft) },
        { prepare: (item, draft) => parts.workContexts.sourceGate.prepare(item, draft) }
      ),
      ...routeProviderSection(router, parts, registry, scopeOf, list?.invalidateSessionMetadata),
      routeNewSession(router, { ...newSessionParts, checkout }),
      routeExplorer(router, {
        host: platform.id,
        files,
        watcher,
        registry,
        system,
        menus: parts.menus,
        claudeReady: parts.claudeReady.ready,
        scopeOf,
        explorers: parts.explorers,
        log
      }),
      routePreview(router, {
        imageNetwork: parts.imageNetwork,
        settings: parts.settings,
        editor: parts.editor,
        host: platform.id,
        files,
        registry,
        system,
        scopeOf,
        previews: parts.previews,
        log
      }),
      routeWorkflowAssistant(router, assistants),
      routeSearch(router, files, registry, scopeOf, log, parts.searches, parts.texts),
      runRoutes,
      routeWorkflows(router, files, registry, projectWrites),
      routeWorkflowImport(router, parts),
      // Vorschlagen darf ein Agent nur Ereignisse, die gerade zum Katalog gehören (workflows/78).
      routeAutopilotProposals(router, parts, (event) => pluginEvents.refusal(event) === undefined),
      routeWorkflow(router, {
        returnSources: {
          // Der Port `Git` erst bei der Frage gelesen, wie jede Abhängigkeit der Routen (architecture/134).
          get git() {
            return parts.git.workflow
          },
          get trees() {
            return reviewTreesOf(parts.git)
          },
          get review() {
            return parts.git.review
          },
          sessions: (root) => list.environmentSessions(root)
        },
        reviewBusy: runRoutes.reviewBusy,
        automaticReview: parts.automaticReview,
        // Bei jeder Frage neu gelesen: Ohne Anbieter gilt der Ordner des Fensters (erweiterungen/27).
        reviewThreads: () => parts.capabilities?.get('review-threads'),
        files,
        board: parts.board,
        images: parts.images,
        reviewProfile,
        workflows: parts.workflows,
        boardConfig: parts.boardConfig,
        costProfile: parts.costProfile,
        appFiles,
        registry,
        shell: system.shell,
        previews: parts.previews,
        scopeOf,
        pathPlatform: pathPlatformFor(platform.id),
        log
      }),
      routeSandbox(router, parts.sandboxes, parts.opener, registry),
      routeSetup(router, {
        files,
        settings: parts.settings,
        appFiles,
        registry,
        log,
        setupAllowed: parts.policy?.setup,
        prompts: parts.prompts,
        skillWrites: projectWrites
      }),
      routeSettings(router, parts.settings),
      routeImports(router, parts.imports, registry, scopeOf, system.dialog),
      routeMcpEndpoint(router, parts.mcpEndpoint),
      routeAgentAccess(router, parts.agentAccess, registry),
      routeClientTokens(router, parts.clientTokens, registry, parts.platform.id),
      routeAgentDoor(router, parts.agentDoor),
      routeMinimapAgents(router, parts.minimapAgents, registry),
      routeMcpProject(router, { files, registry, port: () => parts.settings.get('mcpEndpointPort') }),
      routeEnvironmentFile(router, { environmentFile: parts.environmentFile, registry }),
      routeWhiteboards(router, { whiteboards: createWhiteboardFiles({ files }), registry }),
      routeRecent(router, parts.recentItems, files, registry, log),
      routeReleases(router, parts),
      ...routeWorkContextAreas(router, parts),
      routeAutopilot(router, parts.autopilot, registry, prAutomation(parts)),
      routeTerminal(router, {
        ...{ data, sessions: list, registry, terminals, scopes, log, pty },
        terminalAllowed: parts.policy?.attach,
        claudeCalls: parts.claudeCalls,
        attachPlace: parts.cli.attachPlace,
        accountStop: parts.cli.accountStop
      }),
      routeShell(router, shellParts),
      routeSessions(router, {
        ...sessions,
        checkout,
        nativeSessions: parts.nativeSessions,
        promptText,
        resume: { ...sessions?.resume, terminalAllowed: parts.policy?.terminal, holdBackground: list?.holdBackground },
        quit: parts.quit,
        list,
        registry,
        terminals,
        menus: parts.menus,
        scopes,
        log
      }),
      // Der Bereich `browser.*` bleibt Kern: Die Chat-Vorschau nutzt ihn ohne Studio (erweiterungen/30).
      routeBrowser(router, parts.guests.studio, registry, parts.guests.activeMarking)
    ],
    log
  )
}
