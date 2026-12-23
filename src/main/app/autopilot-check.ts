import { trust } from './autopilot-project'
import { gitStartChecks } from '../ipc/plugins/git-assembly'
import type { Logger } from '../ports/logger'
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

export function inspectStart(parts: AppParts, root: string, directory: string, log: Logger) {
  return checkStart({
    git: async () => (await parts.platform.gitSupport?.check())?.state === 'ready',
    // Die Programmsuche von Claude (cli-aufrufe/07), wie beim Start der App.
    claude: async () => (await parts.agentPrograms.find('claude')) !== undefined,
    auth: async () => (await parts.logged(log).agentProvider.authStatus()) === 'signed-in',
    trust: () => trust(parts, root),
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
}
