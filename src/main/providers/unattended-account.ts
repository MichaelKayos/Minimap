/**
 * Das Konto für alles, was Minimap ohne Wahl im Dialog mit Claude startet (mehrere-konten/08, Q3): immer das
 * Standardkonto des Ordners. Ist es nicht bereit, wartet der Lauf mit dem Grund; ein anderes Konto nimmt er nie.
 */
import type { AccountStop, ProjectStop } from '../../shared/cli-calls/types'
import type { AccountLimit } from '../../shared/provider-quota'
import type { InstanceId } from '../../shared/sessions/provider-target'
import type { UnattendedAccount } from '../ports/unattended-account'

export function createUnattendedAccount({
  defaultAccount,
  stopOf,
  limitOf,
  accountStop
}: {
  defaultAccount: UnattendedAccount['of']
  stopOf(id: string): Promise<AccountStop | undefined>
  limitOf(id: InstanceId): AccountLimit | undefined
  /** Warum das Konto in diesem Projekt nicht gilt (mehrere-konten/18). */
  accountStop(root: string, id: string, cwd?: string): ProjectStop | undefined
}): UnattendedAccount {
  return {
    of: defaultAccount,
    stopIn: accountStop,
    async hold(account, root, cwd) {
      if (!account) return { reason: 'account-missing' }
      const off = accountStop(root, account, cwd)
      if (off) return { reason: off }
      const stop = await stopOf(account)
      if (stop) return { reason: stop }
      const limit = limitOf(account)
      return limit && { reason: 'rate-limited', open: limit.until === undefined }
    }
  }
}
