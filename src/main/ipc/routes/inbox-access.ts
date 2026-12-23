import * as v from 'valibot'
import { projectSetup, type InboxAccess, type InboxCoordinator } from '../../agent-inbox'
import type {
  InboxConfigurationResult,
  InboxSetupResult,
  InboxSetupCommand
} from '../../../shared/agent-inbox/project-setup'
import type { AppFiles } from '../../host'
import type { InboxProfile } from '../../ports/inbox-profile'
import type { GitFiles } from '../../ports/git-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { InboxAccessDecision, InboxAccessResult } from '../../../shared/agent-inbox/access'
import { inboxAccess } from '../../../shared/contract/inbox-access'
import { composeCall } from '../../../shared/cli-calls/compose'
import { inboxServerValues } from '../../../shared/cli-calls/minimap'
import type { AppRouter } from '../sender'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'

interface AccessParts {
  registry: Pick<WindowRegistry, 'environmentOf'>
  inboxAccess: Pick<InboxAccess, 'review'> | undefined
  inboxCoordinator?: Pick<InboxCoordinator, 'resolve' | 'run' | 'connect'> | undefined
  appFiles?: AppFiles
  gitFiles?: GitFiles
  platform?: Pick<HostPlatform, 'id'>
  files?: EnvironmentFiles
  inboxProfile?: InboxProfile
}

const unavailable = { reason: 'unavailable' } as const
const info = v.object({ value: v.object({ version: v.literal(2), registration_required: v.literal(true) }) })

async function setup(parts: AccessParts, sender: Connection, command: InboxSetupCommand): Promise<InboxSetupResult> {
  const { files, inboxProfile, inboxCoordinator, registry } = parts
  const context = registry.environmentOf(sender)?.path
  if (!context || !files || !inboxProfile || !inboxCoordinator) return unavailable
  const live = () => !sender.isClosed() && registry.environmentOf(sender)?.path === context
  const result = await inboxCoordinator.run(context, (root) => projectSetup(files, inboxProfile, root, command, live))
  if (!live()) return unavailable
  if ('reason' in result) {
    if (result.reason === 'stale' || result.reason === 'failed') return { reason: result.reason }
    return unavailable
  }
  return result
}

/** Der Eintrag für Clients: das Inbox-Programm mit dem Aufruf aus dem Weg `minimap.inbox` des Katalogs (cli-aufrufe/06). */
function clientServer(appFiles: AppFiles, system: HostPlatform['id'], context: string) {
  const program = system === 'win32' ? 'minimap-inbox.exe' : 'minimap-inbox'
  const command = appFiles.info().packaged
    ? appFiles.bundled('..', 'bin', program)
    : appFiles.bundled('artifacts', 'inbox', program)
  const call = composeCall('minimap.inbox', {}, { values: inboxServerValues(context) })
  return 'reason' in call ? undefined : { command, args: [...call.args] }
}

async function configuration(
  parts: AccessParts,
  sender: Connection,
  verify: boolean
): Promise<InboxConfigurationResult> {
  const { registry, inboxCoordinator, appFiles, platform, gitFiles } = parts
  const context = registry.environmentOf(sender)?.path
  if (!context || !inboxCoordinator || !appFiles || !platform || !gitFiles) return unavailable
  const resolved = await inboxCoordinator.resolve(context)
  if ('reason' in resolved) return unavailable
  const server = clientServer(appFiles, platform.id, resolved.value.context)
  if (!server) return unavailable
  const installed = (await gitFiles.kind(server.command)) === 'file'
  const config = { mcpServers: { 'minimap-inbox': server } }
  if (verify) {
    const connection = await inboxCoordinator.connect(context)
    if ('reason' in connection) return unavailable
    try {
      // Frische Verbindung ohne Agentenfreigabe. Ausschließlich die Protokollauskunft abfragen.
      const response = await connection.value.request({ name: 'get_inbox_info', arguments: { versions: [2] } })
      if (!v.is(info, response)) return unavailable
    } finally {
      connection.value.close()
    }
  }
  if (sender.isClosed() || registry.environmentOf(sender)?.path !== context) return unavailable
  return {
    value: {
      version: 2,
      environment: resolved.value.root,
      configuration: JSON.stringify(config, null, 2),
      installed,
      verified: verify && installed
    }
  }
}

// Der Renderer übermittelt weder Stamm noch Identität. Nach der Git-Prüfung erneut ans Fenster binden.
export function routeInboxAccess(router: AppRouter, parts: AccessParts) {
  async function apply(sender: Connection, decision?: InboxAccessDecision): Promise<InboxAccessResult> {
    const context = parts.registry.environmentOf(sender)?.path
    if (!context || !parts.inboxAccess) return { reason: 'unavailable' }
    return parts.inboxAccess.review(context, () => parts.registry.environmentOf(sender)?.path === context, decision)
  }
  return router.area(inboxAccess, {
    setup: (command, sender) => setup(parts, sender, command),
    configuration: ({ verify }, sender) => configuration(parts, sender, verify),
    list: (_, sender) => apply(sender),
    decide: (input, sender) => apply(sender, input)
  })
}
