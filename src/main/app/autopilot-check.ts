import { AUTOPILOT_PATH } from '../../shared/autopilot/autopilot-profile'
import { trust } from './autopilot-project'
import { gitStartChecks } from '../ipc/plugins/git-assembly'
import type { Logger } from '../ports/logger'
import type { CallPrograms } from '../ports/agent-cli'
import { isAccountStop, type AccountStop, type StoredOverrides } from '../../shared/cli-calls/types'
import type { CommandAccount } from './autopilot-account'
import type { AppParts } from './app-parts'

export const exitCodes = { git: 3, claude: 4, auth: 5, trust: 6, offline: 7, locked: 8 } as const
const checks = ['git', 'claude', 'auth', 'trust', 'offline', 'locked'] as const
type Problem = keyof typeof exitCodes
export async function checkStart(probes: Record<Problem, () => Promise<boolean>>): Promise<Problem | undefined> {
  for (const reason of checks) {
    try {
      if (!(await probes[reason]())) return reason
    } catch {
      return reason
    }
  }
  return undefined
}

/** Der erste Grund gegen den Start; `account`: Es liegt am Konto selbst, nicht an seiner Anmeldung. */
export async function inspectStart(
  parts: AppParts,
  root: string,
  directory: string,
  log: Logger,
  /** Programmsuche und Abweichungen des Profils, wie die App sie nimmt (cli-aufrufe/48). */
  { programs, stored }: { programs: CallPrograms; stored: StoredOverrides },
  /** Das Standardkonto des Ordners, in dem die Starts laufen (mehrere-konten/08). */
  account: CommandAccount
): Promise<{ event: Problem; account?: AccountStop } | undefined> {
  let stop: AccountStop | undefined
  const loggedParts = () => parts.logged(log, undefined, undefined, undefined, undefined, undefined, programs, stored)
  const event = await checkStart({
    git: async () => (await parts.platform.gitSupport?.check())?.state === 'ready',
    // Die Programmsuche von Claude (cli-aufrufe/07), wie beim Start der App: gewählt und geprüft oder gefunden.
    claude: async () => 'file' in (await programs.locate('claude', { fresh: true })),
    // Dieselbe Frage wie vor dem Start: jede Zugangsart gilt, eine nicht lesbare Anmeldung hält nichts auf (D14).
    auth: async () => {
      const failure = await account.check(loggedParts(), { path: AUTOPILOT_PATH, cwd: root, unattended: true })
      if (isAccountStop(failure?.kind)) stop = failure.kind
      return !failure
    },
    trust: () => trust(parts, root, account.folder),
    offline: gitStartChecks(parts, root).reachable,
    locked: async () => {
      const locks = parts.autopilotLocks?.(directory)
      if (!locks) return false
      try {
        return !locks.busy(root)
      } finally {
        locks.dispose()
      }
    }
  })
  return event && { event, ...(stop && { account: stop }) }
}
