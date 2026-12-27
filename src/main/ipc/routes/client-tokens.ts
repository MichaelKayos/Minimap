/**
 * Anfragen der benannten Client-Tokens (agenten-zugriff/15, Q3): jede gilt nur für die Umgebung des rufenden
 * Fensters, verglichen wie im Register der Zugriffe (`sameFolder`). Ohne Umgebung (Startseite) ist die Liste leer,
 * und Anlegen oder Widerrufen geht nicht. Den Klartext eines neuen Tokens gibt nur `create` zurück; hier wird er
 * weder protokolliert noch gehalten.
 */
import { clientTokens as contract, type ClientTokenRow } from '../../../shared/contract/client-tokens'
import { pathPlatformFor, sameFolder, type PathPlatform } from '../../../shared/path-containment'
import type { ClientTokenEntry, ClientTokens } from '../../agent-api'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export type ClientTokenRouteParts = Pick<ClientTokens, 'create' | 'list' | 'revoke'>

/** Was `RouteDependencies` dafür bekommt. */
export interface ClientTokensDependencies {
  /** Die Client-Tokens fremder Clients (agenten-zugriff/15); ohne sie ist die Liste leer, Anlegen geht nicht. */
  clientTokens?: ClientTokenRouteParts | undefined
}

const rowOf = ({ clientId, name, hint, createdAt }: ClientTokenEntry): ClientTokenRow => ({
  clientId,
  name,
  hint,
  createdAt
})

/** Die Zeilen der Client-Tokens einer Umgebung, älteste zuerst; für `list` und `client-tokens.changed`. */
export function clientTokenRowsIn(
  entries: readonly ClientTokenEntry[],
  environment: string,
  platform: PathPlatform
): ClientTokenRow[] {
  return entries
    .filter((entry) => sameFolder(entry.environment, environment, platform))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(rowOf)
}

export function routeClientTokens(
  router: AppRouter,
  parts: ClientTokenRouteParts | undefined,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  platformId: HostPlatform['id']
) {
  const platform = pathPlatformFor(platformId)
  const environmentOf = (sender: Parameters<WindowRegistry['environmentOf']>[0]) => registry.environmentOf(sender)?.path
  const rowsIn = (environment: string): ClientTokenRow[] =>
    clientTokenRowsIn(parts?.list() ?? [], environment, platform)
  return router.area(contract, {
    list: (_input, sender) => {
      const environment = environmentOf(sender)
      return environment ? rowsIn(environment) : []
    },
    create: async ({ name }, sender) => {
      const environment = environmentOf(sender)
      if (!environment) return { reason: 'no-environment' as const }
      if (!parts) return { reason: 'not-loaded' as const }
      const created = await parts.create(name, environment)
      if ('reason' in created)
        return created.reason === 'unknown-client' ? { reason: 'write-failed' as const } : { reason: created.reason }
      return { token: created.token, entry: rowOf(created.entry) }
    },
    revoke: async ({ clientId }, sender) => {
      const environment = environmentOf(sender)
      if (!environment) return { reason: 'no-environment' as const }
      if (!parts) return { reason: 'not-loaded' as const }
      if (!rowsIn(environment).some((entry) => entry.clientId === clientId))
        return { reason: 'unknown-client' as const }
      const revoked = await parts.revoke(clientId)
      if (!('reason' in revoked)) return revoked
      return revoked.reason === 'invalid-name' ? { reason: 'write-failed' as const } : { reason: revoked.reason }
    }
  })
}
