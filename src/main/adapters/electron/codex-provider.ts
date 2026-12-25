import { safeStorage } from 'electron'
import type { CliCalls } from '../../ports/agent-cli'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import { createAccess } from '../codex/access'
import { planModels } from '../codex/catalogue'
import { protectedStore } from '../codex/credentials'
import { planLogin } from '../codex/plan-login'
import { localServer } from '../codex/process'
import { createCodex } from '../codex/provider'
import { electronShell } from './shell'
import type { CodexAgentApi } from '../../../shared/agent-api/session-server'

export function codexProvider(
  { platform, root, version }: { platform: string; root: string; version: string },
  /** Der Startdienst: Er bereitet App Server und Proben vor (cli-aufrufe/52). */
  calls: Pick<CliCalls, 'prepare' | 'programs'>,
  owners?: CheckoutOwners,
  environment?: () => Readonly<Record<string, string>>,
  agentApi?: CodexAgentApi
) {
  const credentials = protectedStore(root, safeStorage)
  return createCodex({
    access: createAccess(credentials, planLogin(electronShell.openUrl)),
    isolatedProfile: credentials.matches,
    models: planModels,
    ...(agentApi && { operations: (cwd) => agentApi.operations(cwd) }),
    server: localServer(platform, root, calls, { owners, environment, agentApi }),
    version
  })
}
