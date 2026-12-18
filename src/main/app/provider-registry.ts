import type { SessionId } from '../../shared/brands'
import { composeSessionParts } from './aggregate-sessions'
import { targets } from '../../shared/provider-settings'
import { pathPlatformFor } from '../../shared/path-containment'
import type { Settings } from '../settings'
import { createProviderPolicy, createSessionOwnership, type SessionOwnership } from '../providers'
import { efforts, models } from '../../shared/new-session'
import { messages } from '../../shared/i18n/current'
import { app as appContract } from '../../shared/contract/app'
import type { ClaudeStatus } from '../../shared/claude-check'
import { checkClaude, claudeStatusKeeper, createClaudeReady, providerStatusKeeper } from '../claude-check'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { ClaudeCli } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ProviderInstance } from '../ports/provider-instance'
import type { InteractionLaunch } from '../ports/interaction-launch'
import type { AppParts } from './app-parts'
import type { AppFiles } from '../host'
import type { AppData } from '../ports/app-data'
import type { createLifecycle } from './lifecycle'
import type { ProviderTarget } from '../../shared/sessions/provider-offer'
import type { Broadcast } from '../page/publish'
import type { EndpointVariables } from '../mcp-endpoint'
import {
  createProviderPreferences,
  createProviderRegistry,
  type ProviderRegistry,
  type ProviderPolicy
} from '../providers'

/** Recovery, Antworten und Abbruch bleiben an das ursprüngliche Modul gebunden.
 * Vor einem neuen Auftrag müssen Register und Richtlinie erneut zustimmen. */
export function registeredChat(registry: ProviderRegistry, id: string, permitted: ProviderPolicy['allows']) {
  const provider = registry.resolve(id, 'existing')?.native
  if (!provider) throw new Error(messages().failures.providerRegistry.chat)
  const modules = new Map<string, NativeAgentProvider>()
  for (const target of registry.targets('all')) {
    if (target.kind !== 'native') continue
    const native = registry.resolve(target.instanceId, 'existing')?.native
    if (native) modules.set(target.instanceId, native)
  }
  const allows: ProviderPolicy['allows'] = (root, use, cwd) => {
    if (use.kind === 'terminal')
      return !!use.handoff && !!registry.resolve(use.instanceId)?.terminal && permitted(root, use, cwd)
    const bound = modules.get(use.instanceId)
    return (
      use.kind === 'native' &&
      !!bound &&
      registry.resolve(use.instanceId)?.native === bound &&
      permitted(root, use, cwd)
    )
  }
  const others = [...modules.values()].filter((item) => item !== provider)
  return { provider, others, allows }
}

/** Die bisherigen Session- und Inbox-Dienste nutzen dasselbe registrierte Modul.
 * Über neue Starts entscheidet zusätzlich die Richtlinie je Umgebung. */
export function backgroundProvider(
  registry: ProviderRegistry,
  id: string
): AgentProvider & { sessions: AgentSessions } {
  const instance = registry.resolve(id, 'existing')
  if (instance?.terminal?.strategy !== 'background' || !instance.authStatus)
    throw new Error(messages().failures.providerRegistry.background)
  return {
    id: instance.instanceId,
    sessions: instance.terminal.jobs,
    authStatus: instance.authStatus,
    ...(instance.turns ? { turns: instance.turns } : {})
  }
}

export function appProviders(
  agent: AgentProvider & { sessions: AgentSessions },
  native: NativeAgentProvider,
  status: () => ClaudeStatus,
  active?: (id: string) => boolean,
  direct?: NonNullable<ProviderInstance['terminal']>,
  backgroundChat?: NativeAgentProvider,
  sources?: readonly import('../ports/account-quota').AccountQuota[]
) {
  if (backgroundChat && backgroundChat.id !== agent.id) throw new Error(messages().failures.providerRegistry.invalid)
  const providers = createProviderRegistry(active, sources)
  const background = providers.register({
    instanceId: agent.id,
    ...(backgroundChat && { native: backgroundChat }),
    authStatus: () => agent.authStatus(),
    turns: agent.turns,
    terminal: {
      strategy: 'background',
      jobs: agent.sessions,
      async availability() {
        const { state } = status()
        if (state === 'checking') return { reason: 'checking' }
        if (state === 'failed') return { reason: 'unavailable' }
        return { value: { models: models.map((id) => ({ id, efforts: [...efforts], defaultEffort: null })) } }
      }
    }
  })
  const chat = providers.register({ instanceId: native.id, native, ...(direct ? { terminal: direct } : {}) })
  // Bei den festen Instanzen bedeutet eine Kollision einen Fehler im Zusammenbau.
  if ('reason' in background || 'reason' in chat) throw new Error(messages().failures.providerRegistry.invalid)
  return providers
}

export function automaticTurns(
  providers: ProviderRegistry,
  policy: ProviderPolicy,
  turnOwnership: SessionOwnership,
  own: ReturnType<typeof createLifecycle>['own']
) {
  const abort = new AbortController()
  own({ dispose: () => abort.abort() })
  return {
    turnSignal: abort.signal,
    reserveTurn(id: SessionId) {
      const lease = turnOwnership.reserve(id)
      return lease && { dispose: () => lease.release(true) }
    },
    turnsFor(id: string) {
      const turns = providers.resolve(id)?.turns
      return turns && policy.turns(turns, id)
    }
  }
}

function registerAdditional(providers: ProviderRegistry, configuredProviders: readonly ProviderInstance[] = []) {
  for (const instance of configuredProviders) {
    if ('reason' in providers.register(instance)) throw new Error(messages().failures.providerRegistry.invalid)
  }
}

export function composeProviders(
  parts: AppParts,
  {
    agentProvider: background,
    sessionPreferences,
    additionalProviders: configuredProviders
  }: ReturnType<AppParts['logged']>,
  { appData, appFiles, own }: { appData: AppData; appFiles: AppFiles; own: ReturnType<typeof createLifecycle>['own'] },
  settings: () => Settings,
  status: () => ClaudeStatus,
  /** Für die Prozesse der Anbieter: die Variablen des MCP-Endpunkts und die Vorbereitung für `minimap-interactions`. */
  { environment, interactions }: { environment?: EndpointVariables; interactions?: InteractionLaunch } = {}
) {
  function fallback(): ProviderTarget {
    if (settings().get('preferredSessionKind') === 'native') return targets.chat
    return settings().get('defaultProvider') === 'gemini' ? targets.gemini : targets.background
  }
  const preferences = createProviderPreferences(appData, fallback, () => providers.targets('all'), parts.resolveCodex)
  const owners = parts.native.owners?.(appFiles)
  const nativeProvider = own(parts.native.codex(appFiles, owners, environment))
  const providers: ProviderRegistry = appProviders(
    background,
    nativeProvider,
    status,
    preferences.active,
    parts.directTerminal?.(preferences.codexTerminal),
    parts.native.claude && own(parts.native.claude(owners, environment, interactions)),
    parts.accountQuotas?.(() => preferences.codexTerminal().file)
  )
  own(providers.quota)
  const agentProvider = backgroundProvider(providers, background.id)
  registerAdditional(providers, configuredProviders)
  const ownership = createSessionOwnership()
  const session = composeSessionParts(agentProvider, providers, sessionPreferences, appData, ownership)
  void parts.platform.gitSupport?.check()
  const policy = createProviderPolicy(
    appData,
    pathPlatformFor(parts.platform.id),
    agentProvider.id,
    preferences.enabled,
    parts.platform.gitSupport?.ready
  )
  return {
    preferences,
    providers,
    agentProvider,
    nativeProvider,
    previousWriter: owners?.occupied,
    session,
    policy,
    ownership
  }
}

/** Verbindet die bisherige Claude-Prüfung mit der anbieteragnostischen Startprüfung (gemini-integration/02). */
export function composeStartupStatus(parts: {
  platform: HostPlatform
  cli: ClaudeCli
  log: Logger
  providers: ProviderRegistry
  broadcast: Broadcast
}) {
  const { platform, cli, log, providers, broadcast } = parts
  const claudeReady = createClaudeReady()
  let claudeOk = false
  let anyProviderReady = false
  const updateReady = (): void => claudeReady.set(claudeOk || anyProviderReady)
  const claudeStatus = claudeStatusKeeper(
    () => checkClaude(platform, cli, log),
    (status) => {
      claudeOk = status.state === 'ok'
      updateReady()
      broadcast(appContract.claudeStatusChanged, status)
    },
    (error) => log.error('Claude Code prüfen', error)
  )
  const providersStatus = providerStatusKeeper({
    providers: providers.agents(),
    checkClaude: () => claudeStatus.recheck(),
    changed: (status) => {
      anyProviderReady = status.anyReady
      updateReady()
      broadcast(appContract.providersStatusChanged, status)
    },
    onError: (error) => log.error('Anbieter prüfen', error)
  })
  return {
    claudeReady,
    claudeStatus,
    providersStatus,
    start() {
      claudeStatus.start()
      providersStatus.start()
      void providers.quota.start()
    }
  }
}
