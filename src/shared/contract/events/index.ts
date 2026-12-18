/**
 * Der Ereigniskatalog des Kerns (erweiterungen/14, ADR 0027): eine geschlossene
 * Liste, je Bereich eine Datei. Ein neues Ereignis: [Rezept](../../../../docs/howto/anfrage-oder-ereignis.md),
 * Abschnitt „Ereignis des Katalogs“. Jede Änderung an Name oder Nutzlast steht in
 * `docs/breaking-changes.md`.
 */
import * as v from 'valibot'
import type { CoreEvent, CoreEventEntry } from './define'
import { environmentEvents } from './environment'
import { extensionSwitchEvents } from './extension-switch'
import { fileEvents } from './files'
import { sessionEvents } from './session'
import { terminalEvents } from './terminal'
import { ticketEvents } from './ticket'

export const coreEvents = [
  ...sessionEvents,
  ...ticketEvents,
  ...environmentEvents,
  ...terminalEvents,
  ...fileEvents,
  ...extensionSwitchEvents
] as const

type Catalog = (typeof coreEvents)[number]

/** Der Name eines Ereignisses des Katalogs. */
export type CoreEventName = Catalog['name']

/** Die Nutzlast des Ereignisses `N`. */
export type PayloadOf<N extends CoreEventName> =
  Extract<Catalog, { name: N }> extends CoreEventEntry<N, infer P> ? P : never

/** Das Ereignis `N` mit Hülle, wie eine Verbindung es bekommt. */
export type CoreEventOf<N extends CoreEventName> = CoreEvent<N, PayloadOf<N>>

export const coreEventNames = coreEvents.map((entry) => entry.name) as [CoreEventName, ...CoreEventName[]]

/** Irgendein Ereignis des Katalogs mit Hülle: so steht es auch im Journal (eine Zeile je Ereignis). */
export const coreEventSchema = v.union(coreEvents.map((entry) => entry.value)) as v.GenericSchema<unknown, CoreEvent>

const byName: ReadonlyMap<string, CoreEventEntry> = new Map(coreEvents.map((entry) => [entry.name, entry]))

/** Der Eintrag zu einem Namen des Katalogs. */
export function coreEventEntry<N extends CoreEventName>(name: N): CoreEventEntry<N, PayloadOf<N>> {
  return byName.get(name) as CoreEventEntry<N, PayloadOf<N>>
}

export type { CoreEvent } from './define'
