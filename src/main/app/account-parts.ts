/** Die Konten im Zusammenbau (mehrere-konten/02): Speicher, Ordner und was über laufende Sessions bekannt ist. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { pathPlatformFor } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import { CODEX_ACCOUNT, FIRST_ACCOUNT } from '../../shared/accounts/account'
import { join } from 'node:path'
import { codexAccount } from '../adapters/codex/account'
import { claudeLoginCommands } from '../adapters/claude-account/login-command'
import type { ListedAgent } from '../../shared/sessions/provider-io'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { CliCalls } from '../ports/agent-cli'
import type { Logger } from '../ports/logger'
import type { Profile } from '../ports/profile'
import type { WindowRegistry } from '../ports/window-registry'
import { createStateSource } from '../page/state-source'
import type { AccountView } from '../../shared/accounts/account'
import type { Accounts } from '../ipc/routes/accounts'
import {
  createAccountLogins,
  createAccounts,
  createAccountStates,
  createUnattendedAccount,
  type ProviderRegistry,
  type ProviderPolicy
} from '../providers'
import type { UnattendedAccount } from '../ports/unattended-account'
import type { NativeSessions, Sessions } from '../sessions'
import type { Terminals } from '../terminal'
import type { AccountInstances } from './account-instances'
import type { AppParts } from './app-parts'

type RunningParts = Omit<SessionParts, 'nativeSessions' | 'terminals'> & {
  nativeSessions: { overview: Pick<NativeSessions['overview'], 'list' | 'active'> }
}

interface SessionParts {
  registry: Pick<WindowRegistry, 'environmentPages'>
  sessions: Pick<Sessions, 'environmentSessions'>
  nativeSessions: { overview: Pick<NativeSessions['overview'], 'list' | 'active' | 'loginChanged'> }
  /** Die Codex-Terminals der Fenster: Sie stehen in keiner Sessionliste (mehrere-konten/11). */
  terminals: Pick<Terminals, 'shellsOf'>
  /** Wie viele Läufe ohne eigene Session (`claude -p`: Inbox, Workflows, Studio, Autopilot) gerade arbeiten. */
  turnsOf(id: string): number
  /** Wie die App eine Session des Kontos nennt (mehrere-konten/03): So zählt keine doppelt. */
  localId?: AgentSessions['localId']
}

/**
 * Wie viele Sessions, arbeitende Chats und Läufe einer Instanz laufen. Ein unbekannter Ort zählt in den offenen
 * Umgebungen als laufend, damit „Entfernen“ im Zweifel ablehnt; ein ruhender Chat hat keinen Prozess. `agents` nennt, was die CLI des Kontos selbst kennt, auch aus
 * anderen Ordnern und fremden Terminals. Antwortet sie nicht oder ist der native Verlauf nicht lesbar, ist es nicht
 * festzustellen (`undefined`), nie „keine“.
 */
export async function runningSessions(
  id: string,
  { registry, sessions, nativeSessions, turnsOf, localId }: RunningParts,
  agents?: () => Promise<SessionResult<Pick<ListedAgent, 'sessionId'>[]>> | undefined
) {
  const roots = new Set<AbsolutePath>(registry.environmentPages().map(({ environment }) => environment.path))
  const runs = ({ providerId, account, location }: Session) => (account ?? providerId) === id && location !== 'nowhere'
  const listed = await agents?.()
  const chats = nativeSessions.overview.active(id)
  if ((agents && !listed?.ok) || !chats) return undefined
  const nameOf = (sessionId: SessionId) => localId?.(id, sessionId) ?? sessionId
  const found = new Set(chats)
  if (listed?.ok) for (const { sessionId } of listed.value) found.add(nameOf(sessionId))
  for (const root of roots) {
    const uncertain = nativeSessions.overview.list(root).sessions.filter(({ location }) => location === undefined)
    for (const session of [...uncertain, ...(await sessions.environmentSessions(root))])
      if (runs(session)) found.add(nameOf(session.id))
  }
  return found.size + turnsOf(id)
}

/** Die offenen Terminals von Codex. Der Chat zählt nicht: Er hat seine eigene Anmeldung (D18). */
function codexSessions({ registry, terminals }: Pick<SessionParts, 'registry' | 'terminals'>): number {
  const shells = registry.environmentPages().flatMap(({ page }) => terminals.shellsOf(page))
  return shells.filter(({ agent, ended }) => agent === CODEX_ACCOUNT.id && !ended).length
}

type Needs = Pick<AppParts, 'platform' | 'accountFolders'> &
  Pick<ReturnType<AppParts['logged']>, 'accounts'> & {
    log: Pick<Logger, 'info' | 'warn'>
    providers: Pick<ProviderRegistry, 'targets'> & {
      accounts: Pick<AccountInstances, 'sync'> & {
        /** Die Bausteine jedes Kontos, auch des ersten; `undefined`: nicht eingetragen. */
        agentOf(id: string): { sessions: Pick<AgentSessions, 'listAgents'> } | undefined
      }
      quota: Pick<ProviderRegistry['quota'], 'forget' | 'limitOf' | 'onRead'>
    }
    /** Der eine Startdienst der App (cli-aufrufe/45), noch ohne Konto. */
    claudeCalls: CliCalls
    preferences: { defaultAccount: UnattendedAccount['of'] }
    policy: Pick<ProviderPolicy, 'accountStop'>
  }

export function composeAccounts(
  { platform, accountFolders, claudeCalls: calls, accounts, log, providers, preferences, policy }: Needs,
  profile: Pick<Profile, 'accounts'>,
  late: () => SessionParts
): { accounts: Accounts; claudeCalls: CliCalls; unattendedAccount: UnattendedAccount } {
  const changes = createStateSource<[accounts: AccountView[]]>()
  let last = ''
  function show(list: AccountView[]) {
    last = JSON.stringify(list)
    changes.emit(list)
  }
  /** Meldet die Liste nur, wenn sich ein Zustand geändert hat. */
  function refresh() {
    const list = listed()
    if (JSON.stringify(list) !== last) show(list)
  }
  const codex = codexAccount(calls)
  const isCodex = (id: string) => id === CODEX_ACCOUNT.id
  /** Die Konten des Registers, danach das eine von Codex (mehrere-konten/11). */
  function listed(): AccountView[] {
    const state = states.of(CODEX_ACCOUNT.id)
    const folder = register.shown(codex.home() ?? join(accountFolders.home(), '.codex'))
    const startable = providers.targets().some(({ instanceId }) => instanceId === CODEX_ACCOUNT.id)
    const own: AccountView = { ...CODEX_ACCOUNT, folder, first: true, fixed: true, startable, ...(state && { state }) }
    return [...register.list(), own]
  }
  const states = createAccountStates({
    ids: () => listed().map(({ id }) => id),
    accessOf: (id) => (isCodex(id) ? {} : register.accessOf(id)),
    folders: accountFolders,
    signIn: (id) => (isCodex(id) ? codex.signIn() : accounts.signIn(calls, id)),
    limitOf: providers.quota.limitOf,
    changed: refresh
  })
  const running = (id: string) =>
    runningSessions(id, late(), () => providers.accounts.agentOf(id)?.sessions.listAgents())
  const register = createAccounts({
    store: profile.accounts,
    folders: accountFolders,
    firstFolder: () => platform.claudeDir(),
    platform: pathPlatformFor(platform.id),
    running,
    hasTarget: (id) => providers.targets().some(({ instanceId }) => instanceId === id),
    stateOf: states.of,
    // Erst die Instanzen, dann melden: `startable` fragt sie.
    changed: () => {
      providers.accounts.sync(register.further())
      show(listed())
    },
    loginChanged(id) {
      providers.quota.forget(id)
      late().nativeSessions.overview.loginChanged(id)
    },
    log
  })
  /** Die Hilfe der CLI ist für jedes Konto dieselbe; das erste fragt sie, damit keine in einem fremden Ordner läuft. */
  const claudeLogin = claudeLoginCommands(accounts.calls(calls, FIRST_ACCOUNT.id), (id) => accounts.calls(calls, id))
  const logins = createAccountLogins({
    commandsOf: (id) => (isCodex(id) ? codex.commands : register.accessOf(id) ? claudeLogin : undefined),
    async running(id) {
      if (isCodex(id)) return codexSessions(late())
      const counts = await Promise.all(register.sharing(id).map(running))
      // Dieselbe Session kann in zwei Konten eines Ordners stehen: nicht zusammenzählen.
      return counts.reduce(
        (most, count) => (most === undefined || count === undefined ? undefined : Math.max(most, count)),
        0
      )
    },
    async check(id) {
      // Codex nennt keine Kontokennung: Nach jedem An- oder Abmelden gelten die alten Fenster nicht mehr.
      if (isCodex(id)) providers.quota.forget(id)
      await states.check(id)
    },
    stateOf: (id) => listed().find((account) => account.id === id)?.state
  })
  accounts.bind(register)
  providers.accounts.sync(register.further())
  providers.quota.onRead(refresh)
  return {
    accounts: { ...register, list: listed, ...logins, check: states.check, onChanged: changes.on },
    // Aufrufe ohne Konto, etwa die Version, laufen im ersten; `forAccount` gibt die eines bestimmten.
    claudeCalls: accounts.calls(calls, FIRST_ACCOUNT.id),
    // Jeder Start ohne Wahl im Dialog nimmt das Standardkonto des Ordners und weicht nie aus (mehrere-konten/08).
    unattendedAccount: createUnattendedAccount({
      defaultAccount: preferences.defaultAccount,
      // Das eine Konto von Codex steht nicht im Register; seine Anmeldung prüft der Turn.
      stopOf: async (id) => (isCodex(id) ? undefined : register.stopOf(id)),
      limitOf: providers.quota.limitOf,
      accountStop: policy.accountStop
    })
  }
}
