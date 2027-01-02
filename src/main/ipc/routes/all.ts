import { createStateSource } from '../../page/state-source'
/**
 * Alle Routen der App an einer Stelle. Je Bereich prüft `router.area` beim Übersetzen, dass jeder Eintrag einen
 * Handler hat; dass jeder Bereich hier aufgerufen wird, prüft der Test `coverage.test.ts`. Was der Zusammenbau den
 * Routen gibt, steht in `route-dependencies.ts`.
 */
import { pathPlatformFor } from '../../../shared/path-containment'
import type { RouteDependencies } from './route-dependencies'
import { closedEvents } from '../../data-folder'
import { MAIN_PART, RECIPIENT } from '../../ports/data-folder'
import type { GitFiles } from '../../ports/git-files'
import type { TracePorts } from '../../diagnostics'
import { createEnvironmentRuns } from '../../workflow'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { createWhiteboardFiles } from '../../whiteboards'
import { routeApp } from './app'
import { routeGrantJournal } from './grant-journal'
import { routeWorkflowAssistant } from './workflow-assistant'
import { assistantsOf } from './assistants'
import { prAutomation } from './pr-automation'
import { routeAutopilot } from './autopilot'
import { routeProjectMap } from './board-look-ups'
import { routeProjectKit } from './project-kit'
import { routeFeedback } from './feedback'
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
import { routeNewSession } from './new-session'
import { routineParts, sessionRouteParts } from './session-route-parts'
import { chatWorktrees, createChatReads, openToAgents, startOwner } from '../../device-sessions'
import { chatTerminal } from './handoff-terminal'
import { routeNative } from './native'
import { scheduledChecks } from './native-automation'
import { routePreview } from './preview'
import { routeImports } from './outside-import'
import { routeProviderSection } from './provider-routes-parts'
import { routeRecent } from './recent'
import { routeReleases } from './releases'
import { routeUpdates } from './updates'
import { setTimeout as delay } from 'node:timers/promises'
import { routeWorkContextAreas } from './work-context-areas'
import { routeSearch } from './search'
import { routeSessions } from './sessions'
import { routeAgentDoor } from './agent-door'
import { routeAgentAccess } from './agent-access'
import { windowGlance } from './agent-operations'
import { routeMinimapAgents } from './minimap-agents'
import { routeAutopilotProposals } from './autopilot-proposals'
import { routeClientTokens } from './client-tokens'
import { routeSettings } from './settings'
import { linkPlaces } from './link-places'
import { backlogFeatures } from './backlog-features'
import { mentionPlaces } from './mention-places'
import { routeMcpEndpoint } from './mcp-endpoint'
import { routeEnvironmentFile } from './environment-file'
import { routeWhiteboards } from './whiteboards'
import { routeMcpProject } from './mcp-project'
import { deviceAdminOf, terminalDeviceAdmin } from './paired-devices'
import { routeSandbox } from './sandbox'
import { routeSetup } from './setup'
import { routeBrowser } from './browser'
import { routeShell } from './shell'
import { routeTerminal } from './terminal'
import { reviewSourcesOf } from './review-sources'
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
import { currentBranchOf } from '../../../shared/git/worktree-output'
import { repositoryOf } from '../../../shared/sessions/native-folder-facts'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { extensionApiParts } from './extension-api-parts'
import { routeUserExtensions } from './user-extensions'
import { createPageReload } from '../../windows'
import { routeExtensionHost } from './extension-host'
import type { EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'

export type { RouteDependencies, RunningExtensions } from './route-dependencies'

/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (architecture/64). */
export function routeAll(
  router: AppRouter,
  parts: RouteDependencies,
  traces: TracePorts,
  sealedGit: Parameters<typeof mainPlugins>[1]
): Disposable {
  const { platform, claudeStatus, data, pty, terminals, sessions } = parts
  const { files, watcher, registry, system, appFiles, list, log, scopes } = parts
  const { scopeOf } = scopes
  /** Womit eine Route für ihr Fenster am Tor fragt (agenten-zugriff/43). */
  const operations = { gate: parts.agentGate, registry, scopeOf }
  const reload = createPageReload({ leave: parts.leave, dialog: system.dialog, scopeOf, registry })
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
  parts.connectAssistant?.(assistants)
  // Umbenennen in den Kosten gilt so gleich für die Ansprüche auf Pull Requests (workflows/85).
  const machine = machineLabelsOf(parts)
  const pluginParts = {
    ...parts,
    gitFiles,
    worktreeHolds,
    setupAllowed,
    machine,
    assistants: {
      ...assistants,
      isolatedAssistants: parts.isolatedAssistants,
      policy: parts.policy,
      accounts: parts.unattendedAccount
    }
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
  const since = (cursor: EventId | undefined, keep: (event: CoreEvent) => boolean | Promise<boolean> = () => true) =>
    Promise.resolve().then(() => parts.eventJournal.since(cursor, (event) => accepted(event) && keep(event)))
  // Die Routen der Kern-Erweiterungen, je eine in ihrem Bereich (erweiterungen/03), mit dem Schalter der Liste (07).
  const plugins = switchMainPlugins(mainPlugins(traces, sealedGit), router, pluginParts, log, {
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
  // Die Projektkarte liest Pull Requests nur, solange deren Erweiterung läuft; der Eventkatalog nennt nur, was läuft.
  parts.connectExtensions?.({ running: plugins.running, manifests: extensionEvents.manifests })
  // Ereignisse der Kern-Erweiterungen gehören zum Katalog, solange sie laufen (architecture/123).
  const pluginEvents = pluginEventCatalog(plugins.running)
  // `events_since` für Agenten liest mit demselben Katalog (architecture/126).
  connectExtensionEvents(parts, accepted)
  // Auslöser und Warteknoten der Workflows hören auf den Strom und lesen nach wie eine Verbindung (architecture/129).
  const feed = parts.localEvents && { every: parts.localEvents.every, since, accepts: accepted }
  const closedEvent = (event: CoreEvent) => closedEvents(files.dataFolder, RECIPIENT)(event)
  const routines = routineParts(parts, feed && openToAgents(feed, closedEvent))
  const runs = createEnvironmentRuns({ ...parts, feed, interceptors, closedEvent })
  parts.connectWorkflowRuns(runs)
  parts.connectReview?.(reviewSourcesOf(parts, list, runs.reviewBusy))
  // Die Wege bekommen nur die Texte aus dem einen Dienst der Prompttexte (cli-aufrufe/22).
  const promptText: PromptTextOf = (id) => parts.prompts.filled(id)
  return disposeAll(
    [
      ...(routines ? [routines] : []),
      plugins,
      routeApp(router, { ...parts, claude: claudeStatus, shell: system.shell, switchOff, plugins }),
      routeProjectKit(router, operations),
      routeFeedback(router, parts, operations),
      routeProjectMap(router, operations),
      routeClipboard(router, system.clipboard, registry, log),
      routeCosts(router, costRequestsOf(parts, machine), parts.registry),
      routeEnvironments(router, parts.opener, log),
      routeEvents(router, parts.liveEvents, parts.eventJournal, {
        environmentOf: (sender) => registry.environmentOf(sender)?.path,
        accepts: accepted,
        refusal: pluginEvents.refusal,
        closed: () => closedEvents(files.dataFolder, MAIN_PART)
      }),
      routeExtensionEvents(router, extensionEvents),
      // Die API v1 der Erweiterungen, für Fenster und Erweiterungs-Host (erweiterungen/09).
      routeExtensionApi(router, extensionApiParts(parts)),
      routeUserExtensions(router, parts.userExtensions, registry, parts.extensionHost, reload),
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
          operations: { gate: parts.agentGate, registry, scopeOf },
          clock: { now: Date.now, wait: (ms) => delay(ms) },
          screenChanges: createStateSource<[]>,
          profile: appFiles.file('remote-control'),
          autoStart: settings.get('remoteControlAutoStart') && !parts.shareRefused,
          ...parts.aroundUpdate,
          agentBranches: parts.agentBranches,
          agentWakes: parts.agentWakes,
          askForPages: parts.askForPages,
          linkOwnChat: parts.linkOwnChat,
          links: {
            places: linkPlaces({ ...parts, pathPlatform: pathPlatformFor(platform.id) }, () =>
              parts.capabilities?.get('pull-request-sessions')
            ),
            marks: parts.chatLinks,
            serially: createSerially()
          },
          mentions: mentionPlaces({ ...parts, files }, parts.recentItems),
          features: backlogFeatures({ ...parts, files }, Date.now),
          pathPlatform: pathPlatformFor(platform.id),
          registry,
          ownerOf: startOwner(registry, parts.opener.chosenEnvironments),
          recentEnvironments: parts.opener.recentEnvironments,
          openEnvironments: parts.opener.chosenEnvironments,
          openProject: parts.openProject,
          list,
          terminals,
          permitted: parts.policy?.terminal ?? (() => false),
          ...{ favorites: parts.sessionFavorites, reads: createChatReads(parts.chatReads) },
          groups: parts.chatGroups,
          order: parts.chatOrder,
          sessionAgents: parts.sessionAgents,
          pullOrder: parts.pullOrder,
          heldMessages: parts.heldMessages,
          answerSenders: parts.answerSenders,
          phoneKey: parts.phoneKey,
          wakes: parts.chatWakes,
          events: feed && {
            ...openToAgents(feed, closedEvent),
            accepts: (name) => pluginEvents.refusal(name) === undefined
          },
          watcher,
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
          routines,
          agentProfiles: () => parts.capabilities?.get('agent-profiles'),
          agentPages: () => parts.capabilities?.get('agent-pages'),
          agentQuestions: () => parts.capabilities?.get('agent-questions'),
          promptText,
          files,
          publish: parts.ideaPublish,
          publishWork: parts.workPublish,
          quota: parts.providers.quota.ofChat,
          branchOf: async (cwd) => currentBranchOf(await parts.gitCli.currentBranch(cwd)),
          repositoryOf: async (root) => {
            const origin = await parts.gitCli.pushUrls(root, 'origin', false)
            return repositoryOf('reason' in origin ? undefined : origin.stdout.split('\n')[0])?.url
          },
          branches: parts.handedPulls,
          log,
          host: parts.remote,
          serveShare: parts.serveShare,
          terminalAdmin: terminalDeviceAdmin(parts),
          dataFolder: files.dataFolder,
          deviceGate: parts.deviceGate,
          devices: parts.devices,
          certificate: parts.remoteCertificate,
          admin: deviceAdminOf(operations)
        },
        windowGlance({ gate: parts.agentGate, registry }),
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
      routeWorkflowAssistant(router, { ...assistants, operations }),
      routeSearch(router, files, registry, scopeOf, log, parts.searches, parts.texts),
      runs,
      routeWorkflowRuns(router, operations),
      routeWorkflows(router, operations),
      routeWorkflowImport(router, { ...parts, operations }),
      // Vorschlagen darf ein Agent nur Ereignisse, die gerade zum Katalog gehören (workflows/78).
      routeAutopilotProposals(router, parts, (event) => pluginEvents.refusal(event) === undefined),
      routeWorkflow(router, {
        files,
        board: parts.board,
        images: parts.images,
        operations,
        registry,
        shell: system.shell,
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
        skillWrites: parts.projectWrites
      }),
      routeSettings(router, parts.settings, registry),
      routeImports(router, parts.imports, registry, scopeOf, system.dialog),
      routeMcpEndpoint(router, parts.mcpEndpoint),
      routeAgentAccess(router, parts.agentAccess, operations),
      routeGrantJournal(router, operations),
      routeClientTokens(router, parts.clientTokens, operations, platform.id),
      routeAgentDoor(router, parts.agentDoor),
      routeMinimapAgents(router, parts.minimapAgents, registry),
      routeMcpProject(router, { files, registry, port: () => parts.settings.get('mcpEndpointPort') }),
      routeEnvironmentFile(router, { environmentFile: parts.environmentFile, registry }),
      routeWhiteboards(router, { whiteboards: createWhiteboardFiles({ files }), registry }),
      routeRecent(router, parts.recentItems, files, registry, log),
      routeReleases(router, parts),
      routeUpdates(router, parts),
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
        operations: { gate: parts.agentGate, registry, scopeOf },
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
