/**
 * Die Routen für den Erweiterungs-Host-Prozess (erweiterungen/12, Vertrag `src/shared/contract/extension-host.ts`):
 * nur seine Verbindung darf rufen (`clients`). Alles geht an die Aufsicht (`plugins/extension-host.ts`).
 */
import { extensionHost } from '../../../shared/contract/extension-host'
import type { Disposable } from '../../ports/disposable'
import type { ExtensionHost } from '../plugins/extension-host'
import type { AppRouter } from '../sender'

export function routeExtensionHost(
  router: AppRouter,
  host: Pick<ExtensionHost, 'parts' | 'cursor' | 'enter' | 'failed' | 'reply' | 'alive'>
): Disposable {
  return router.area(extensionHost, {
    parts: async () => (await host.parts()).map(({ key, manifest, code }) => ({ key, manifest, code })),
    cursor: () => ({ cursor: host.cursor() ?? null }),
    enter: ({ key }) => host.enter(key),
    failed: ({ key, reason }) => host.failed(key, reason),
    reply: ({ call, answer }) => host.reply(call, answer),
    alive: () => host.alive()
  })
}
