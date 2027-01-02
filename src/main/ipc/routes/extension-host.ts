/**
 * Die Routen für den Erweiterungs-Host-Prozess (erweiterungen/12, Vertrag `src/shared/contract/extension-host.ts`):
 * nur seine Verbindung darf rufen (`clients`). Alles geht an die Aufsicht (`plugins/extension-host.ts`).
 */
import { extensionHost } from '../../../shared/contract/extension-host'
import type { Disposable } from '../../ports/disposable'
import type { ExtensionHost } from '../plugins/extension-host'
import type { AppRouter } from '../sender'
import type { HostRoutes } from './user-extensions'

export function routeExtensionHost(
  router: AppRouter,
  host: Pick<ExtensionHost, 'parts' | 'startsAtOnce' | 'cursor' | 'enter' | 'failed' | 'reply' | 'alive'> &
    Pick<HostRoutes, 'status' | 'diagnostic' | 'activated'> &
    Partial<Pick<ExtensionHost, 'isCurrent'>>
): Disposable {
  // Nach dem Hostwechsel dürfen verspätete Meldungen den neuen Lauf nicht mehr verändern.
  const current = (sender: import('../../ports/connection').Connection) => host.isCurrent?.(sender) ?? true
  return router.area(extensionHost, {
    diagnostic: ({ key, event }, sender) => host.diagnostic?.(sender, key, event),
    parts: async () =>
      (await host.parts()).map((part) => ({
        key: part.key,
        manifest: part.manifest,
        code: part.code,
        start: host.startsAtOnce(part)
      })),
    cursor: () => ({ cursor: host.cursor() ?? null }),
    activated: ({ key }, sender) => host.activated?.(key, sender),
    enter: ({ key }, sender) => {
      if (current(sender)) host.enter(key)
    },
    failed: ({ key, reason }, sender) => {
      if (current(sender)) host.failed(key, reason)
    },
    reply: ({ call, answer }, sender) => host.reply(call, answer, sender),
    // Das Statuswort eines Haupt-Teils (erweiterungen/28); die Aufsicht prüft es gegen das Manifest der Instanz.
    status: ({ key, word }, sender) => {
      if (current(sender)) host.status?.(key, word)
    },
    alive: (_, sender) => {
      if (current(sender)) host.alive()
    }
  })
}
