import { beginTurn } from '../sessions'
import { sessionServersOf, type SessionServerEndpoint } from './session-servers'
import type { SessionBindings } from '../ports/session-origins'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { composeSessionParts } from './aggregate-sessions'
import { targets } from '../../shared/provider-settings'
import { pathPlatformFor } from '../../shared/path-containment'
import type { Settings } from '../settings'
import { createProviderPolicy, createSessionOwnership, type CodexProgram, type SessionOwnership } from '../providers'
import { callPreparation, noPrograms, type CliCallOverrides, type ProgramLookup } from '../cli-calls'
import { isFurtherAccount } from '../../shared/accounts/instance'
import { accountPreferences, accountSessions } from './account-sessions'
import { createAccountInstances } from './account-instances'
import { backgroundInstance } from './background-instance'
import type { AccountPlace, CliCalls, LocateProgram } from '../ports/agent-cli'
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
import { usageFoldersOf, type FurtherAccounts } from './account-watchers'
import type { AccountAgent, AppParts } from './app-parts'
import type { AppFiles } from '../host'
import type { ProviderProfile } from '../ports/provider-profile'
import type { createLifecycle } from './lifecycle'
import type { ProviderTarget } from '../../shared/sessions/provider-target'
import type { Broadcast } from '../page/publish'
import type { LocalEvents } from '../page/local-events'
import { quotaAfterRun, quotaAfterTurns, sharedQuota } from './quota-turns'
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
    if (target.kind !== 'native' || isFurtherAccount(target.instanceId)) continue
    const native = registry.resolve(target.instanceId, 'existing')?.native
    if (native) modules.set(target.instanceId, native)
  }
  /** Die weiteren Konten kommen und gehen zur Laufzeit (mehrere-konten/04). */
  const later = (key: string) => (isFurtherAccount(key) ? registry.resolve(key, 'existing')?.native : undefined)
  const allows: ProviderPolicy['allows'] = (root, use, cwd) => {
    if (use.kind === 'terminal')
      return !!use.handoff && !!registry.resolve(use.instanceId)?.terminal && permitted(root, use, cwd)
    const bound = modules.get(use.instanceId) ?? later(use.instanceId)
    return (
      use.kind === 'native' &&
      !!bound &&
      registry.resolve(use.instanceId)?.native === bound &&
      permitted(root, use, cwd)
    )
  }
  const others = [...modules.values()].filter((item) => item !== provider)
  return { provider, others, later, allows }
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
  sources?: readonly import('../ports/account-quota').AccountQuota[],
  /** Anmeldung und Agenten-Turns der CLI von Codex, unter derselben Instanz wie Chat und Terminal (agent-inbox/17). */
  codex?: Pick<AgentProvider, 'authStatus' | 'turns'>
) {
  if (backgroundChat && backgroundChat.id !== agent.id) throw new Error(messages().failures.providerRegistry.invalid)
  const providers = createProviderRegistry(active, sources)
  const background = providers.register(backgroundInstance(agent, status, backgroundChat))
  const chat = providers.register({ instanceId: native.id, native, ...codex, ...(direct ? { terminal: direct } : {}) })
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
    /** Das Limit der Konten für den Autopiloten (mehrere-konten/10). */
    accountLimits: providers.quota,
    reserveTurn(id: SessionId) {
      const lease = turnOwnership.reserve(id, 'autopilot')
      return lease && { dispose: () => lease.release(true) }
    },
    turnsFor(id: string, environment?: AbsolutePath) {
      const turns = providers.resolve(id)?.turns
      return turns && policy.turns(turns, id, 'autopilot', environment)
    }
  }
}

function registerAdditional(providers: ProviderRegistry, configuredProviders: readonly ProviderInstance[] = []) {
  for (const instance of configuredProviders) {
    if ('reason' in providers.register(instance)) throw new Error(messages().failures.providerRegistry.invalid)
  }
}

/** Anmeldung und Agenten-Turns der CLI von Codex, wenn die Plattform sie mitbringt (agent-inbox/17). */
const codexAgentOf = (parts: AppParts, ...given: Parameters<NonNullable<AppParts['codexAgent']>>) =>
  parts.codexAgent?.(...given)

export function composeProviders(
  parts: AppParts,
  {
    agentProvider: firstAgent,
    sessionPreferences,
    additionalProviders: configuredProviders,
    localServers,
    promptText,
    accounts,
    accountAgent
  }: ReturnType<AppParts['logged']>,
  profile: ProviderProfile,
  bindings: SessionBindings,
  appFiles: AppFiles,
  own: ReturnType<typeof createLifecycle>['own'],
  settings: () => Settings,
  status: () => ClaudeStatus,
  /**
   * Für die Prozesse der Anbieter: die Variablen des MCP-Endpunkts und (`endpoint`) das Token je Session
   * (agenten-zugriff/15), ob ein Ordner in einer Umgebung liegt, und seine Operationen: daraus der Server `minimap`
   * für eigene Sessions (agenten-zugriff/11, `session-servers.ts`).
   */
  {
    environment,
    sessionRegister,
    endpoint,
    claudeCalls,
    programs,
    overrides,
    log
  }: {
    sessionRegister?: import('../sessions').SessionService
    environment?: EndpointVariables
    endpoint?: SessionServerEndpoint
    /** Der Startdienst über `claude` der Plattform (cli-aufrufe/45), für Codex und das Kontingent. */
    claudeCalls?: CliCalls | undefined
    /** Die eine Programmsuche je Anbieter (cli-aufrufe/07); die Einstellung „Programm“ von Codex wählt dort. */
    programs?: ProgramLookup | undefined
    /** Die Abweichungen je Weg (cli-aufrufe/08); `--safe-mode` von Claude steht dort als `safe-mode`. */
    overrides?: Pick<CliCallOverrides, 'of'> | undefined
    log?: Pick<Logger, 'warn'> | undefined
  } = {},
  runtime?: import('../ports/runtime-observer').RuntimeObserver
) {
  const sessionTokens = endpoint?.tokenOfSession
  const stored = overrides && ((path: string) => overrides.of(path))
  const serversOn = () => settings().get('mcpServerMinimap')
  const agentApis = sessionServersOf(parts.agentApiServer?.(appFiles), endpoint, serversOn)
  function fallback(): ProviderTarget {
    if (settings().get('preferredSessionKind') === 'native') return targets.chat
    return settings().get('defaultProvider') === 'gemini' ? targets.gemini : targets.background
  }
  const preferences = createProviderPreferences(profile, fallback, () => providers.targets('all'), codexOf(programs))
  const owners = parts.native.owners?.(appFiles)
  // Codex und das Kontingent nehmen den vorbereiteten Aufruf desselben Startdiensts (cli-aufrufe/52).
  const calls = claudeCalls ?? callPreparation({ programs: programs ?? noPrograms })
  const nativeProvider = own(parts.native.codex(appFiles, calls, owners, environment, agentApis.codex))
  const claudeChat = parts.native.claude
  const turnParts = {
    files: parts.files,
    ...{ sessionTokens, promptText, stored, programs, accounts, log },
    agentApi: agentApis.claude
  }
  const chatOf = claudeChat && ((account?: AccountPlace) => claudeChat(owners, environment, { ...turnParts, account }))
  // Die Instanzen entstehen gleich danach; gefragt wird erst bei einem Start (mehrere-konten/04).
  const agentOf = (account: string) => instances.agentOf(account)
  const further: FurtherAccounts<AccountAgent> = {
    ids: () => instances.ids(),
    agentOf,
    folderOf: (id) => instances.folderOf(id),
    onChanged: (listener) => instances.onChanged(listener)
  }
  const claudeFolder = () => parts.platform.claudeDir()
  const background = {
    ...firstAgent,
    sessions: accountSessions(firstAgent.sessions, further, bindings.accounts, claudeFolder)
  }
  const providers: ProviderRegistry = appProviders(
    background,
    nativeProvider,
    status,
    preferences.active,
    parts.directTerminal?.(preferences.codexTerminal, calls, agentApis.terminal),
    chatOf && own(chatOf()),
    claudeCalls && parts.accountQuotas?.(claudeCalls),
    codexAgentOf(parts, calls, promptText, appFiles)
  )
  own(providers.quota)
  const agentProvider = backgroundProvider(providers, background.id)
  const quotaOf = parts.furtherQuota
  const furtherQuota = quotaOf && claudeCalls && ((id: string) => quotaOf(id, claudeCalls))
  registerAdditional(providers, configuredProviders)
  const instances = own(createAccountInstances(providers, status, accountAgent, chatOf, furtherQuota))
  // Gespräche und MCP-Server der Schleife von Ollama enden mit der App, nach den nativen Sessions (später angemeldet).
  if (localServers) own(localServers)
  const ownership = sessionRegister?.ownership ?? createSessionOwnership()
  const session = composeSessionParts(
    agentProvider,
    providers,
    accountPreferences(sessionPreferences, agentOf),
    bindings,
    ownership
  )
  void parts.platform.gitSupport?.check()
  const policy = createProviderPolicy(
    profile.rules,
    pathPlatformFor(parts.platform.id),
    agentProvider.id,
    preferences.enabled,
    parts.platform.gitSupport?.ready,
    quotaAfterRun(providers.quota, runtime),
    profile.accountChoice,
    beginTurn(sessionRegister)
  )
  return {
    preferences,
    /**
     * `accounts`: hält die Instanzen der weiteren Konten auf dem Stand ihres Registers (mehrere-konten/04).
     * `usageFolders`: die Ordner aller Konten für das Kostenbuch (mehrere-konten/03).
     */
    providers: {
      ...providers,
      quota: sharedQuota(providers.quota),
      // Auch das erste Konto nennt seine laufenden Sessions selbst (D9); ohne es gälte „keine“.
      accounts: { ...instances, agentOf: (id: string) => (id === firstAgent.id ? firstAgent : agentOf(id)) },
      usageFolders: () => usageFoldersOf(claudeFolder(), further, background.sessions)
    },
    agentProvider,
    nativeProvider,
    previousWriter: owners?.occupied,
    session,
    policy,
    ownership
  }
}

/**
 * Der alte Schlüssel `claudeSafeMode` (agenten-zugriff/11) für die Migration nach `cli-calls.json` (cli-aufrufe/08):
 * Erst nach dem Umzug fällt er weg; die Einstellungen entstehen nach diesem Teil und werden erst beim Lesen gefragt.
 */
export function legacySafeMode(settings: () => Pick<Settings, 'get' | 'set'>) {
  return { get: () => settings().get('claudeSafeMode'), clear: () => settings().set('claudeSafeMode', false) }
}

/** Das Programm von Codex für „Installation prüfen“ (`providers.executable`); ohne Programmsuche keins. */
function codexOf(programs: ProgramLookup | undefined): CodexProgram | undefined {
  return programs && { chosen: () => programs.chosen('codex'), locate: () => programs.locate('codex') }
}

/** Verbindet die bisherige Claude-Prüfung mit der anbieteragnostischen Startprüfung (gemini-integration/02). */
export function composeStartupStatus(parts: {
  checked?: (status: import('../../shared/agent-provider').ProvidersCheckStatus) => void
  platform: HostPlatform
  cli: ClaudeCli
  log: Logger
  providers: ProviderRegistry
  broadcast: Broadcast
  /** Woher die Enden der Turns kommen und welches Konto eine Session von Claude hat (mehrere-konten/09). */
  events: Pick<LocalEvents, 'on'>
  sessions: Pick<AgentSessions, 'accountOf'>
  own: ReturnType<typeof createLifecycle>['own']
  /** Die eine Programmsuche (cli-aufrufe/07): Wo Claude liegt, prüft der erste Schritt. */
  locate: LocateProgram
}) {
  const { platform, cli, log, providers, broadcast, locate } = parts
  parts.own(quotaAfterTurns(parts.events, providers.quota, (id) => parts.sessions.accountOf?.(id)))
  const check = { claudeInstallCommand: platform.claudeInstallCommand, locate: () => locate('claude', { fresh: true }) }
  const claudeReady = createClaudeReady()
  let claudeOk = false
  let anyProviderReady = false
  /** Welche der beiden Prüfungen noch läuft. */
  const open = { claude: true, providers: true }
  const updateReady = (): void => claudeReady.set(claudeOk || anyProviderReady, open.claude || open.providers)
  const claudeStatus = claudeStatusKeeper(
    () => checkClaude(check, cli, log),
    (status) => {
      claudeOk = status.state === 'ok'
      open.claude = status.state === 'checking'
      updateReady()
      broadcast(appContract.claudeStatusChanged, status)
    },
    (error) => log.error('Claude Code prüfen', error)
  )
  const providersStatus = providerStatusKeeper({
    // Der Zustand weiterer Konten steht bei den Konten (mehrere-konten/09), nicht bei den Anbietern.
    providers: providers.agents().filter(({ id }) => !isFurtherAccount(id)),
    checkClaude: () => claudeStatus.recheck(),
    changed: (status) => {
      anyProviderReady = status.anyReady
      open.providers = status.state === 'checking'
      parts.checked?.(status)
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
