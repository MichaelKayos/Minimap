/**
 * Die Route für eigene Ereignisse der Erweiterungen (erweiterungen/16, Vertrag `src/shared/contract/extension-events.ts`):
 * Fenster (Renderer-Teile) und der Erweiterungs-Host (Haupt-Teile) senden `ext.<id>.*`; der Katalog
 * (`plugins/extension-events.ts`) prüft Absender und Manifest und gibt es dem Sink. `extensionEventsOf` baut den
 * Katalog aus dem Lader, der Aufsicht über den Host und dem Schalter `disabledPlugins`.
 */
import { extensionEvents } from '../../../shared/contract/extension-events'
import type { OwnEventSink } from '../../page/event-sink'
import type { Connection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Settings } from '../../settings'
import { createExtensionEvents, type ExtensionEvents } from '../plugins/extension-events'
import type { ExtensionHost } from '../plugins/extension-host'
import type { UserExtensions } from '../plugins/user-extensions'
import type { AppRouter } from '../sender'

interface CatalogParts {
  userExtensions: Pick<UserExtensions, 'readyManifests' | 'manifestOf'>
  extensionHost: Pick<ExtensionHost, 'parts' | 'failures' | 'safeMode'>
  settings: Pick<Settings, 'get'>
  ownEvents: OwnEventSink
}

/**
 * Was läuft: im abgesicherten Start nichts; sonst die bereiten der letzten Lesung, nicht abgeschaltet und nicht von
 * der Aufsicht abgeschaltet. Für den Host die Haupt-Teile, die er gerade hat; für ein Fenster die Instanz seines Ordners.
 */
export function extensionEventsOf(
  parts: CatalogParts,
  registry: Pick<WindowRegistry, 'environmentOf'>
): ExtensionEvents {
  const { userExtensions, extensionHost: host } = parts
  const off = (id: string) =>
    host.safeMode || parts.settings.get('disabledPlugins').includes(id) || host.failures().has(id)
  /** Im Host die Instanz, die er hat, solange die Aufsicht sie nicht abschaltete (je Instanz). */
  const inHost = async (id: string) => {
    const part = (await host.parts()).find((one) => one.id === id)
    return part && !host.failures().has(part.key) ? part.manifest : undefined
  }
  const inWindow = (sender: Connection, id: string) =>
    userExtensions.manifestOf(id, registry.environmentOf(sender)?.path)
  const forSender = (sender: Connection, id: string) => {
    if (sender.kind === 'extension-host') return inHost(id)
    return sender.kind === 'window' ? inWindow(sender, id) : undefined
  }
  return createExtensionEvents({
    running: () => userExtensions.readyManifests().filter(({ id }) => !off(id)),
    runningFor: async (sender, id) => (off(id) ? undefined : forSender(sender, id)),
    sink: parts.ownEvents
  })
}

export function routeExtensionEvents(router: AppRouter, catalog: Pick<ExtensionEvents, 'publish'>): Disposable {
  return router.area(extensionEvents, {
    publish: (input, sender) => catalog.publish(sender, input)
  })
}
