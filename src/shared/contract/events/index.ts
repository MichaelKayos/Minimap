/**
 * Der Ereigniskatalog (erweiterungen/14, ADR 0027, ADR 0033): eine geschlossene
 * Liste aus den Ereignissen des Kerns, je Bereich eine Datei, und denen der
 * Kern-Erweiterungen aus `corePlugins` (`events` in `definePlugin`,
 * architecture/123). Ein neues Ereignis: [Rezept](../../../../docs/howto/anfrage-oder-ereignis.md),
 * Abschnitt „Ereignis des Katalogs“. Jede Änderung an Name oder Nutzlast steht in
 * `docs/breaking-changes.md`.
 *
 * Die Typen sind statisch und vollständig, gleich ob eine Kern-Erweiterung gerade
 * läuft. Zur Laufzeit fehlen die Ereignisse einer abgeschalteten: Sie meldet
 * nichts, ein Abo darauf bekommt einen Grund, das Nachlesen überspringt sie
 * (`main/ipc/plugins/plugin-events.ts`).
 */
import * as v from 'valibot'
import { accessEvents } from './access'
import { corePlugins } from '../../plugins'
import type { CoreEvent, CoreEventEntry } from './define'
import { environmentEvents } from './environment'
import { extensionSwitchEvents } from './extension-switch'
import { fileEvents } from './files'
import { mcpEndpointEvents } from './mcp-endpoint'
import { sessionEvents } from './session'
import { terminalEvents } from './terminal'
import { ticketEvents } from './ticket'
import { workflowEvents } from './workflow'

/** Die Ereignisse des Kerns selbst; keine Erweiterung darf sie senden. */
export const kernelEvents = [
  ...sessionEvents,
  ...ticketEvents,
  ...environmentEvents,
  ...terminalEvents,
  ...fileEvents,
  ...extensionSwitchEvents,
  ...workflowEvents,
  ...mcpEndpointEvents,
  ...accessEvents
] as const

/** Ein Ereignis irgendeiner Kern-Erweiterung: die Vereinigung ihrer Listen (bei mehreren schließt `flatMap` sie nicht selbst). */
type PluginEventEntry = NonNullable<(typeof corePlugins)[number]['events']>[number]

/** Der ganze Katalog: die Ereignisse des Kerns, dann die der Kern-Erweiterungen in der Folge von `corePlugins`. */
export const coreEvents = [
  ...kernelEvents,
  ...corePlugins.flatMap((plugin): readonly PluginEventEntry[] => plugin.events ?? [])
]

type Catalog = (typeof coreEvents)[number]

/** Der Name eines Ereignisses des Katalogs. */
export type CoreEventName = Catalog['name']

/** Der Name eines Ereignisses des Kerns selbst. */
export type KernelEventName = (typeof kernelEvents)[number]['name']

/** Die Nutzlast des Ereignisses `N`. */
export type PayloadOf<N extends CoreEventName> =
  Extract<Catalog, { name: N }> extends CoreEventEntry<N, infer P> ? P : never

/** Das Ereignis `N` mit Hülle, wie eine Verbindung es bekommt. */
export type CoreEventOf<N extends CoreEventName> = CoreEvent<N, PayloadOf<N>>

export const coreEventNames = coreEvents.map((entry) => entry.name) as [CoreEventName, ...CoreEventName[]]

/** Irgendein Ereignis des Katalogs mit Hülle: so steht es auch im Journal (eine Zeile je Ereignis). */
export const coreEventSchema = v.union(coreEvents.map((entry) => entry.value)) as v.GenericSchema<unknown, CoreEvent>

const byName: ReadonlyMap<string, CoreEventEntry> = new Map(coreEvents.map((entry) => [entry.name, entry]))

/** Wem ein Ereignis gehört: `core` dem Kern, sonst die `id` seiner Kern-Erweiterung. */
const owners: ReadonlyMap<string, string> = new Map([
  ...kernelEvents.map(({ name }) => [name, 'core'] as const),
  ...corePlugins.flatMap(({ id, events }) => (events ?? []).map(({ name }) => [name, id] as const))
])

/** Wem das Ereignis `name` gehört: `core`, die `id` einer Kern-Erweiterung, oder niemandem im Katalog. */
export function eventOwner(name: string): string | undefined {
  return owners.get(name)
}

/** Der Eintrag zu einem Namen des Katalogs. */
export function coreEventEntry<N extends CoreEventName>(name: N): CoreEventEntry<N, PayloadOf<N>> {
  return byName.get(name) as CoreEventEntry<N, PayloadOf<N>>
}

export type { CoreEvent } from './define'
