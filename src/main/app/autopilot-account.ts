/**
 * Das Konto, in dem `minimap autopilot` startet (mehrere-konten/08): das Standardkonto des Ordners aus dem Profil, dieselbe
 * Wahl wie im Fenster. Die Prüfung vor dem Start läuft, bevor der Zusammenbau steht, und liest darum selbst.
 */
import { FIRST_ACCOUNT } from '../../shared/accounts/account'
import { accountStopOf, defaultAccountOf, isClaudeInstance } from '../../shared/accounts/instance'
import { knownNeed } from '../../shared/autopilot/account-wait'
import { AUTOPILOT_PATH } from '../../shared/autopilot/autopilot-profile'
import { startSettingsOf } from '../../shared/autopilot/config'
import { startInstance } from '../../shared/autopilot/unattended-start'
import type { AbsolutePath } from '../../shared/brands'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import type { Failure } from '../../shared/failure'
import { pathPlatformFor } from '../../shared/path-containment'
import { targets } from '../../shared/provider-settings'
import type { Logger } from '../ports/logger'
import type { Profile } from '../ports/profile'
import type { StartCheck } from '../ports/agent-cli'
import type { AccountNeedOfStart } from '../autopilot'
import type { ClaudeCli } from '../ports/claude-cli'
import type { UnattendedAccount } from '../ports/unattended-account'
import { createAccounts } from '../providers'
import type { AppParts } from './app-parts'

/**
 * Was das Standardkonto des Ordners vor einem Start des Wächters vom Nutzer braucht: dieselbe Prüfung wie beim Start
 * selbst. Einen anderen Anbieter prüft sein eigener Start.
 */
export function startNeed({
  accountOf,
  cli
}: {
  accountOf(root: AbsolutePath): ReturnType<UnattendedAccount['of']>
  cli: Pick<ClaudeCli, 'checkStart' | 'accountStop'>
}): AccountNeedOfStart {
  return async (root, config) => {
    const account = startInstance(startSettingsOf(config), accountOf(root))
    if (account === undefined) return 'account-missing'
    const off = cli.accountStop?.(root, account)
    if (off) return off
    if (!isClaudeInstance(account)) return undefined
    const failure = await cli.checkStart?.({ path: AUTOPILOT_PATH, cwd: root, unattended: true, account })
    return knownNeed(failure?.kind)
  }
}

export interface CommandAccount {
  /** Der Ordner eines weiteren Kontos; `undefined`: das erste, es erbt die Umgebung (D12). */
  folder: string | undefined
  /** Was gegen einen Start in genau diesem Konto spricht; nie fragt es ersatzweise ein anderes. */
  check(logged: ReturnType<AppParts['logged']>, start: StartCheck): Promise<Failure | undefined>
}

export function commandAccount(
  { accountFolders, platform }: Pick<AppParts, 'accountFolders' | 'platform'>,
  profile: Pick<Profile, 'accounts' | 'providers'>,
  root: AbsolutePath,
  log: Logger
): CommandAccount {
  const settings = profile.providers.load(root, () => targets.background)
  const id = settings && defaultAccountOf(settings)
  const missing = { folder: undefined, check: async () => refusalFailure('account-missing') }
  if (!id) return missing
  const off = accountStopOf(settings, id)
  if (off) return { folder: undefined, check: async () => refusalFailure(off) }
  if (id === FIRST_ACCOUNT.id)
    return { folder: undefined, check: async ({ agentProvider }, start) => agentProvider.sessions.checkStart?.(start) }
  const register = createAccounts({
    store: profile.accounts,
    folders: accountFolders,
    firstFolder: () => platform.claudeDir(),
    platform: pathPlatformFor(platform.id),
    // Eintragen und Entfernen gibt es hier nicht, nur die Prüfung.
    running: async () => undefined,
    hasTarget: () => true,
    changed: () => {},
    log
  })
  const access = register.accessOf(id)
  if (!access) return missing
  const { folder } = access
  return {
    folder,
    async check({ accounts, accountAgent }, start) {
      accounts.bind(register)
      const agent = accountAgent?.({ id, folder })
      try {
        return agent ? await agent.sessions.checkStart?.(start) : refusalFailure('account-missing')
      } finally {
        agent?.dispose?.()
      }
    }
  }
}
