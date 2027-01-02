/**
 * Die eigenen Ereignisse eines Manifests als Einträge des Katalogs (architecture/124): dieselbe Form wie die einer
 * Kern-Erweiterung aus `defineEvents`, mit dem Bereich `ext.<id>` (erweiterungen/16) und dem englischen Text des
 * Titels als Satz. Gesendet wird weiter mit der strengen Prüfung `ownEventPayloadOf` (kein Feld zu viel).
 */
import { inGroup, type CoreEventEntry } from '../contract/events/define'
import { defineEvents, type EventSpec } from '../contract/events/define-events'
import type { ExtensionManifest } from './manifest'

/** Je Ereignis des Manifests sein Eintrag `ext.<id>.<was-geschah>`. */
export function manifestEvents(manifest: ExtensionManifest): CoreEventEntry[] {
  const specs: Record<string, EventSpec> = Object.fromEntries(
    Object.entries(manifest.events).map(([name, { title, payload }]) => [
      name,
      { summary: manifest.messages.en[title] ?? title, payload: payload as NonNullable<EventSpec['payload']> }
    ])
  )
  return inGroup('extensions', defineEvents(`ext.${manifest.id}`, specs)) as CoreEventEntry[]
}
