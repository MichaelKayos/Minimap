import { catalogSessionCommands } from '../catalog-session-commands'
/**
 * Phase 4 des Zusammenbaus: die Arbeit in den Umgebungen. Git mit den Worktrees, Kosten, Sessions und Chats, der
 * Autopilot und die Prüfung der Anbieter. Mehr braucht der Autopilot ohne Fenster nicht.
 */
import { CODEX_ACCOUNT } from '../../../shared/accounts/account'
import { targets } from '../../../shared/provider-settings'
import { assembleGit } from '../../ipc/plugins/git-assembly'
import { autopilotWiring, incrementsOf } from '../autopilot-parts'
import { nativeOccupancy, nativeRegistry } from '../native-lifecycle'
import { sessionControl } from '../../sessions'
import { createRemovalProtection } from '../pr-removal'
import { namedChats } from '../named-chats'
import { automaticTurns, composeStartupStatus, registeredChat } from '../provider-registry'
import { endWithSessions } from '../session-servers'
import { wireSessions } from '../session-wiring'
import { workContextStorage } from '../work-context-parts'
import type { Base, Start } from './base'
import type { ProviderPhase } from './providers'
import type { WindowPhase } from './windows'

export function composeWorkPhase(
  { parts, shell, headless, late }: Start,
  base: Base,
  core: ProviderPhase,
  { registry, images, opener }: WindowPhase
) {
  const { platform, files, gitFiles } = parts
  const { appFiles, log, own, broadcast, profile, prompts, programs, callOverrides, dialog } = base
  const { boardConfig, reviewProfile, providers, preferences, policy, ownership, session, agentProvider } = core
  const { terminals, board, events, localEvents, scopeOf, contributions, runtimes } = core
  const { cli, data: claudeData } = session
  // Der eine Weg zu Git (architecture/134): Die feste Erweiterung Git baut den Port aus den rohen Ports. Darin die
  // Worktrees der Umgebungen (worktree-management/08), deren Ordner zur Zuordnung der Sessions gehören, die Zustimmung
  // zu Befehlen aus dem Repo und die Vorbereitung neuer Worktrees.
  const workContexts = workContextStorage({ own, parts, appFiles, gitFiles, files, events })
  const protectRemoval = createRemovalProtection(
    {
      ...{ files, workContexts, ports: parts.pluginPorts, log },
      ...{ prProfile: profile.pullRequests, workflows: profile.workflows }
    },
    () => late.get('git')
  )
  const gitService = assembleGit({
    protectRemoval,
    boardConfig,
    worktreeProfile: profile.worktrees,
    ...parts,
    reviewProfile,
    log,
    previousWriter: core.previousWriter,
    rootsChanged: () => {
      images.rootsChanged()
      late.get('sessions').schedulePush()
    },
    occupied: nativeOccupancy(platform, () => late.get('sessions'), terminals, profile.workflows)
  })
  const { git } = own(gitService)
  const { usageFolders } = providers
  const costs = own(parts.costs({ costProfile: profile.costs, worktrees: git.worktrees, log, usageFolders }))
  late.bind({ git, costs })
  // Ändern sich die Worktrees einer Umgebung, liest ihr Board neu und beobachtet deren Ticket-Ordner.
  own(git.worktrees.onViewsChanged((environmentPath) => board.watch.worktreesChanged(environmentPath)))
  // Ein geändertes Ticket in einem Worktree: Dort fragt der nächste Blick nach dem Status (remote-control/313).
  own(board.watch.onWorktree(git.worktrees.touched))
  // Sessions und ihre Aktionen; Terminals und Worktrees nehmen beide aus demselben Behälter.
  const { sessions, actions } = wireSessions(
    { platform, cli, data: claudeData, gitFiles, terminals, worktrees: git.worktrees },
    {
      headlessRoot: headless?.root,
      // Codex und Ollama haben Agenten-Turns, aber keine Liste von Sessions.
      enabled: () =>
        providers
          .agents()
          .some(({ id }) => id !== CODEX_ACCOUNT.id && id !== targets.ollama.instanceId && preferences.active(id)),
      sessionRegister: core.sessionRegister,
      origins: profile.origins,
      registry,
      events,
      recentEnvironments: opener.recentEnvironments,
      openEnvironments: opener.openEnvironments,
      chosenEnvironments: opener.chosenEnvironments,
      pluginSessions: contributions.ownSessions,
      nativeClaudeIds: () => late.get('nativeSessions').claudeIds(agentProvider.sessions.localId),
      onFocus: (listener) => shell.on('browser-window-focus', listener),
      log
    },
    // Vor jedem Wecken neue Tokens: Werkzeugsätze und der Server `minimap`.
    {
      ...{ files, dialog, scopeOf, sessionServerFiles: core.sessionServerFiles },
      sessionTools: core.capabilities,
      directTerminalOf: session.directTerminalOf
    }
  )
  own(sessions)
  own(endWithSessions(core.sessionServerFiles, localEvents))
  const chat = {
    ...namedChats(registeredChat(providers, core.nativeProvider.id, policy.allows), base.mainThread),
    accountStop: policy.accountStop
  }
  const nativeSessions = own(
    nativeRegistry(chat, profile.history, git.nativeFolders, parts, ownership, sessions, prompts, [
      ...profile.sessionRemains,
      { name: 'work-contexts', clear: async (ids) => 'value' in (await workContexts.forgetSessions([...ids])) }
    ])
  )
  late.bind({ sessions, actions, nativeSessions })
  // Der Start ohne Klick (always-on-agents/03) und die Wächter des Autopilots, einer je offenem Ordner (04).
  const { autopilot, ticketClaims, sessionStart } = own(
    autopilotWiring(
      {
        automation: gitService.automation,
        github: parts.github,
        handedPulls: parts.handedPulls,
        increments: incrementsOf({ files, git, workContexts, ports: parts.pluginPorts, log }, profile),
        platform,
        cli,
        ...automaticTurns(providers, policy, ownership, own),
        accountOf: core.unattendedAccount.of,
        accountsChanged: core.accounts.onChanged,
        data: claudeData,
        files,
        terminals,
        boardConfig,
        pilotProfile: profile.autopilot,
        chatWakes: profile.chatWakes,
        agentQuestions: () => core.capabilities.get('agent-questions'),
        appFiles,
        registry,
        scopeOf,
        log,
        terminalAllowed: policy.automation,
        // Ticketläufe bekommen `minimap` wie jeder Terminal-Start.
        sessionServerFiles: core.sessionServerFiles,
        questionAsks: contributions,
        nativeFolders: git.nativeFolders,
        gitCli: parts.gitCli,
        ...{ callOverrides, prompts, workflows: profile.workflows },
        ...{ locks: base.locks, headless, local: base.local },
        changed: core.tray.refresh
      },
      { board, sessions, nativeSessions, actions, worktrees: git.worktrees },
      parts.exposeUnattendedStart
    )
  )
  // Anbieter werden im Hintergrund geprüft; kein Fenster wartet darauf (app-rahmen/32, gemini-integration/02).
  const startupStatus = composeStartupStatus({
    platform,
    cli,
    log,
    providers,
    ...{ broadcast, own, events: localEvents, sessions: agentProvider.sessions },
    locate: programs.locate,
    checked: runtimes.checked
  })
  const { claudeReady, claudeStatus, providersStatus } = startupStatus
  late.bind({
    autopilot,
    claudeStatus,
    sessionCommands: catalogSessionCommands({
      dependencies: sessionStart,
      needsApproval: (root) => git.worktrees.needsApproval(root),
      stop: (id) => sessionControl.stop('terminal', actions.stop, id),
      native: nativeSessions,
      sessions,
      book: core.sessionRegister,
      rename: actions.rename,
      terminals,
      providers,
      folders: git.nativeFolders,
      pulls: () => core.capabilities.get('pull-request-sessions'),
      promptText: (id) => prompts.filled(id)
    })
  })
  return {
    ...{ workContexts, gitService, git, costs, sessions, actions, nativeSessions, autopilot, ticketClaims },
    ...{ startupStatus, claudeReady, claudeStatus, providersStatus }
  }
}

export type WorkPhase = ReturnType<typeof composeWorkPhase>
