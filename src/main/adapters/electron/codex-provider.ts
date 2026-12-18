import { safeStorage } from 'electron'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import { createAccess } from '../codex/access'
import { planModels } from '../codex/catalogue'
import { protectedStore } from '../codex/credentials'
import { planLogin } from '../codex/plan-login'
import { localServer } from '../codex/process'
import { createCodex } from '../codex/provider'
import { electronShell } from './shell'

export function codexProvider(platform: string, root: string, version: string, owners?: CheckoutOwners) {
  const credentials = protectedStore(root, safeStorage)
  return createCodex({
    access: createAccess(credentials, planLogin(electronShell.openUrl)),
    isolatedProfile: credentials.matches,
    models: planModels,
    server: localServer(platform, root, 'approval', owners),
    version
  })
}
