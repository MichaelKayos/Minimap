/**
 * Die Route für eigene Ereignisse der Erweiterungen (erweiterungen/16, Vertrag `src/shared/contract/extension-events.ts`):
 * Fenster (Renderer-Teile) und der Erweiterungs-Host (Haupt-Teile) senden `ext.<id>.*`; der Katalog
 * (`plugins/extension-events.ts`) prüft Absender und Manifest und gibt es dem Sink. `extensionEventsOf` baut den
 * Katalog aus dem Lader, der Aufsicht über den Host und dem Schalter `pluginSwitches` (`isSwitchedOff`).
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import type { EventJournal } from '../../ports/event-journal'
import type { ExtensionToolAnswers } from '../plugins/extension-tool-answers'
import { extensionEvents } from '../../../shared/contract/extension-events'
import { corePlugins } from '../../../shared/plugins'
import { isSwitchedOff } from '../../../shared/plugins/order'
import type { OwnEventSink } from '../../page/event-sink'
import { closedEvents } from '../../data-folder'
import { RECIPIENT, type KnowsDataFolder } from '../../ports/data-folder'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Settings } from '../../settings'
import { createExtensionEvents, type ExtensionEvents } from '../plugins/extension-events'
import type { ExtensionHost } from '../plugins/extension-host'
import type { UserExtensions } from '../plugins/user-extensions'
import type { AppRouter } from '../sender'

/** Die laufenden Nutzer-Erweiterungen für `events.list` (agenten-zugriff/79). */
export interface RunningManifests {
  /** Ihre Manifeste in dieser Umgebung: aus den Nutzerdaten und aus ihrem eigenen Ordner, nie aus einem anderen Projekt. */
  manifests(environment: AbsolutePath): readonly ExtensionManifest[]
}

interface CatalogParts {
  userExtensions: Pick<UserExtensions, 'keyOf' | 'environmentOf' | 'manifestOf' | 'shownManifests'>
  extensionHost: Pick<ExtensionHost, 'parts' | 'failures' | 'safeMode'>
  settings: Pick<Settings, 'get'>
  ownEvents: Pick<OwnEventSink, 'publishOwn'>
}

/**
 * Was läuft: im abgesicherten Start nichts; sonst die bereiten der letzten Lesung, nicht abgeschaltet und nicht von
 * der Aufsicht abgeschaltet. Für den Host die Haupt-Teile, die er gerade hat; für ein Fenster die Instanz seines Ordners.
 */
export function extensionEventsOf(
  parts: CatalogParts,
  registry: Pick<WindowRegistry, 'environmentOf'>
): ExtensionEvents & RunningManifests {
  const { userExtensions, extensionHost: host } = parts
  const off = (id: string) =>
    host.safeMode || isSwitchedOff(id, corePlugins, parts.settings.get('pluginSwitches')) || host.failures().has(id)
  function instance(id: string, environment?: AbsolutePath) {
    if (off(id)) return
    const key = userExtensions.keyOf(id, environment)
    if (!key || host.failures().has(key)) return
    const root = key === id ? null : userExtensions.environmentOf(key)
    if (root === undefined || (root !== null && root !== environment)) return
    const manifest = userExtensions.manifestOf(id, environment)
    if (!manifest) return
    return { key, manifest, origin: { version: 1 as const, environment: root } }
  }
  const events = createExtensionEvents({
    running(id, origin) {
      const current = instance(id, origin.environment ?? undefined)
      if (current?.origin.environment === origin.environment) return current.manifest
    },
    async runningFor(sender, id) {
      if (sender.core) return
      if (sender.kind === 'window') return instance(id, registry.environmentOf(sender)?.path)
      if (sender.kind !== 'extension-host' || off(id)) return
      // Alte Host-Aufrufe tragen nur die ID. Bei mehreren Instanzen nie eine erraten.
      const candidates = (await host.parts()).filter((part) => part.id === id)
      const part = candidates[0]
      if (!part || candidates.length !== 1) return
      const current = instance(id, userExtensions.environmentOf(part.key))
      if (current?.key === part.key) return current
    },
    sink: parts.ownEvents
  })
  return {
    ...events,
    manifests: (environment) =>
      userExtensions.shownManifests(environment).flatMap(({ id }) => instance(id, environment)?.manifest ?? [])
  }
}

export function routeExtensionEvents(router: AppRouter, catalog: Pick<ExtensionEvents, 'publish'>): Disposable {
  return router.area(extensionEvents, {
    publish: (input, sender) => catalog.publish(sender, input)
  })
}

/**
 * Der Werkzeugzugriff liest nur Ereignisse, die sowohl der Katalog als auch die Anfrage zulassen. Er gehört einem
 * Agenten: Was Minimaps Datenordner nennt, fehlt (agenten-zugriff/65).
 */
export function connectExtensionEvents(
  parts: {
    eventJournal: Pick<EventJournal, 'since'>
    files?: KnowsDataFolder | undefined
    extensionToolAnswers: Pick<ExtensionToolAnswers, 'connectEvents'>
  },
  accepted: (event: CoreEvent) => boolean
) {
  parts.extensionToolAnswers.connectEvents((cursor, keep) => {
    const closed = closedEvents(parts.files?.dataFolder, RECIPIENT)
    return parts.eventJournal.since(
      cursor,
      (event) => accepted(event) && keep(event) && closed(event).then((hidden) => !hidden)
    )
  })
}
