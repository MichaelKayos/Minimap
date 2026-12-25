/**
 * Die Routen der Oberfläche im Zusammenbau: Aus den Phasen (`phases/`) entsteht `RouteDependencies`, die Routen
 * melden sich an und der Erweiterungs-Host startet danach. Was eine Route Neues braucht, kommt hier dazu; steht es
 * in einer Phase schon unter dem Namen der Route, in `sameNames`.
 */
import { createImports } from '../outside-file-sync'
import { routeAll, type RouteDependencies } from '../ipc/routes/all'
import { accountTurns } from '../providers'
import type { AppCommands } from '../ports/menu-host'
import type { AppParts } from './app-parts'
import { explorerParts } from './explorer-parts'
import { composeMinimapAgents } from './minimap-agents-parts'
import { nativeTools } from './native-lifecycle'
import type { hostOf } from './extension-host-parts'
import { profileRoutes } from './route-resources'
import { createReleases } from '../releases'
import { workflowConfigOf } from '../workflow'
import { workflowTicketClaim } from './ticket-claims'
import { wireReviews } from './wire-reviews'
import { workContextParts } from './work-context-parts'
import { withWorkflowActors } from './workflow-actors'
import type { Base } from './phases/base'
import type { ProviderPhase } from './phases/providers'
import type { WindowPhase } from './phases/windows'
import type { WorkPhase } from './phases/work'

/** Die Phasen des Zusammenbaus (`phases/`) und was die letzte vor den Routen baut. */
interface Built {
  parts: AppParts
  base: Base
  core: ProviderPhase
  window: WindowPhase
  work: WorkPhase
  router: Parameters<typeof routeAll>[0]
  preview: RouteDependencies['preview']
  hosted: ReturnType<typeof hostOf>
  /** Das Menü der App; es entsteht erst nach den Routen, darum erst beim Aufruf gefragt. */
  appMenu: () => AppCommands
}

/** Was eine Route unter demselben Namen bekommt, wie der Zusammenbau es hält. */
function sameNames({ parts, base, core, window, work }: Built) {
  const { platform, files, watcher, gitFiles } = parts
  const { appFiles, system, language, prompts, settings, programs, callOverrides, pty, mcpEndpoint } = base
  const { providers, preferences, policy, ownership, agentProvider, accounts, claudeCalls, unattendedAccount } = core
  const { terminals, board, leave, quit, scopes, liveEvents, localEvents, eventJournal, ownEvents, events } = core
  const { userExtensions, startReport, tray, contributions, guests, capabilities } = core
  const { registry, images, opener } = window
  const { git, nativeSessions, costs, autopilot, claudeStatus, providersStatus, claudeReady } = work
  return {
    ...{ platform, files, watcher, gitFiles },
    ...{ appFiles, system, language, prompts, settings, programs, callOverrides, pty, mcpEndpoint },
    ...{ providers, preferences, policy, ownership, accounts, claudeCalls, unattendedAccount, agentProvider },
    ...{ terminals, board, leave, quit, scopes, liveEvents, localEvents, eventJournal, ownEvents, events },
    ...{ userExtensions, startReport, tray, contributions, guests, capabilities },
    ...{ registry, images, opener },
    ...{ git, nativeSessions, costs, autopilot, claudeStatus, providersStatus, claudeReady }
  }
}

/** Die Laufzeit der Minimap-Agenten (agents-actors-and-personas/71); sie endet vor den Fenstern. */
function minimapAgentsOf({ parts, base, core, window }: Built) {
  const { appFiles, log, own, prompts, settings, endpointParts } = base
  const server = parts.agentApiServer?.(appFiles)
  return own(
    composeMinimapAgents({
      files: parts.files,
      log,
      key: parts.agentJournalKey(appFiles),
      prompts,
      contributions: core.contributions,
      events: core.localEvents,
      server: () => (settings.get('mcpServerMinimap') ? server : undefined),
      tokenOfAgent: endpointParts.tokenOfAgent,
      accounts: core.unattendedAccount,
      agentOf: (id) => core.providers.agent(id),
      policy: core.policy,
      ownership: core.ownership,
      gate: window.agentApi.gate
    })
  )
}

/** Meldet die Routen an (der Abbau meldet sie über `own` wieder ab) und startet danach den Erweiterungs-Host. */
export function routeRequests(built: Built): void {
  const { parts, base, core, window, work, hosted } = built
  const { profile, own, log } = base
  const direct = sameNames(built)
  const { files, nativeSessions, registry, board, git, events, agentProvider, policy, capabilities } = direct
  const { reviewProfile, boardConfig } = core
  const reviewer = direct.unattendedAccount.of
  const dependencies: RouteDependencies = {
    ...direct,
    preview: built.preview,
    cli: core.session.cli,
    data: core.session.data,
    directTerminalFor: core.session.directTerminalFor,
    sessionServerFiles: core.sessionServerFiles,
    agentRuns: base.sessionTokens.runs,
    ollama: base.loggedParts.ollama,
    trackActivity: core.runtimes.trackActivity,
    studioInventory: core.runtimes.read,
    list: work.sessions,
    sandboxes: window.sandboxes.routes,
    agentAccess: window.agentApi.agentAccess,
    clientTokens: window.agentApi.clientTokens,
    connectProposals: window.agentApi.connectProposals,
    agentDoor: window.agentApi.agentDoor,
    minimapAgents: minimapAgentsOf(built),
    ...(parts.imports && { imports: own(createImports(parts.imports(direct.appFiles.file('outside-file-sync')))) }),
    automaticReview: own(
      wireReviews({ board, boardConfig, reviewProfile, nativeSessions, files, registry, events, log, git, reviewer })
    ),
    claimTicket: workflowTicketClaim(work.ticketClaims, direct.autopilot, direct.claudeStatus),
    imageNetwork: parts.imageNetwork,
    gitCli: parts.gitCli,
    sessionIdOf: work.sessions.sessionIdOfAttachId,
    sessions: work.actions,
    ...nativeTools(parts),
    windows: {
      showStartPage: window.windows.showStartWindow,
      showMenu: (page, point) => parts.menus.popupAppMenu(page, point)
    },
    commands: {
      run: (page, id) => built.appMenu().run(page, id),
      recording: () => built.appMenu().recording()
    },
    worktrees: git.worktrees,
    ...hosted.routes,
    // Dateien, Vorschau, Suche und Checkout je Fenster.
    ...explorerParts({
      files,
      watcher: direct.watcher,
      scopeOf: core.scopeOf,
      log,
      images: direct.images,
      previewTickets: core.previewTickets,
      textSearch: parts.textSearch
    }),
    // Der Basisordner kommt vom Board: bei jedem Lesen neu, und mit jedem Stand, den es einem Fenster zeigt.
    releases: own(
      createReleases({
        files,
        watcher: direct.watcher,
        scopeOf: core.scopeOf,
        log,
        rootOf: async (environment) => (await workflowConfigOf({ boardConfig, files }, environment)).root,
        onBoard: board.watch.onSnapshot
      })
    ),
    assistantProvider: agentProvider.turns
      ? { ...agentProvider, turns: accountTurns(direct.unattendedAccount, (id) => direct.providers.agent(id), policy) }
      : agentProvider,
    ...parts.workflowPorts,
    menus: parts.menus,
    ...profileRoutes(profile, log),
    log,
    // Arbeitsstände und ihr optionaler MCP-Zugang (M15, Tickets 49 und 69).
    ...workContextParts({
      own,
      parts,
      appFiles: direct.appFiles,
      platform: direct.platform,
      cli: core.session.cli,
      workContexts: work.workContexts,
      sessions: work.sessions,
      nativeSessions,
      broadcast: base.broadcast
    }),
    ports: parts.pluginPorts,
    sessionTools: capabilities,
    localTools: base.offers
  }
  own(
    routeAll(
      built.router,
      withWorkflowActors(dependencies, parts.setupShell, parts.gitFiles, parts.workflowHttp),
      base.traces.ports,
      work.gitService.main
    )
  )
  hosted.start()
}
