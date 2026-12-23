import type { StoredOverrides } from '../../../shared/cli-calls/types'
import { safeStorage } from 'electron'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import { createAccess } from '../codex/access'
import { planModels } from '../codex/catalogue'
import { protectedStore } from '../codex/credentials'
import { planLogin } from '../codex/plan-login'
import { localServer } from '../codex/process'
import { createCodex } from '../codex/provider'
import { electronShell } from './shell'
import type { SessionServerFor } from '../../../shared/agent-api/session-server'

export function codexProvider(
  { platform, root, version }: { platform: string; root: string; version: string },
  /** Das Programm aus der einen Programmsuche (cli-aufrufe/07). */
  find: () => Promise<string | undefined>,
  owners?: CheckoutOwners,
  environment?: () => Readonly<Record<string, string>>,
  agentApi?: SessionServerFor,
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
  stored?: StoredOverrides
) {
  const credentials = protectedStore(root, safeStorage)
  return createCodex({
    access: createAccess(credentials, planLogin(electronShell.openUrl)),
    isolatedProfile: credentials.matches,
    models: planModels,
    server: localServer(platform, root, find, 'approval', owners, environment, agentApi, stored),
    version
  })
}
