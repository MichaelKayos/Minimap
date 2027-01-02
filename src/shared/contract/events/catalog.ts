/**
 * Der Eventkatalog (agenten-zugriff/79, K1 bis K3): jedes Ereignis des Kerns, der laufenden Kern-Erweiterungen und der
 * laufenden Nutzer-Erweiterungen, aus seiner Definition (`coreEvents`, `manifestEvents`), geordnet nach Gruppe, Bereich und
 * Name. Eine zweite Liste gibt es nicht. `events.list` und `events.describe` antworten daraus, und
 * `tests/support/event-catalog.ts` schreibt mit derselben Folge `docs/ereignisse.md`. Rein.
 */
import * as v from 'valibot'
import { coreEvents, eventOwner } from '.'
import type { CoreEventEntry, EventGroup } from './define'
import { EVENT_GROUPS } from '../../agent-api/event-groups'
import { toJson } from '../manifest'
import type { ExtensionManifest } from '../../extension-api/manifest'
import { manifestEvents } from '../../extension-api/manifest-events'
import { ownEventCatalog } from '../../extension-tools/catalog'
import { asObject } from '../../util/as-object'
import { shownFields } from '../../workflows/event-list'
import { requiredFields } from '../../workflows/required-filter'
import { filterFieldsOf, isCoreName } from '../../workflows/trigger-events'
import type { OperationCatalog } from '../../agent-api/define-operation'
import { CALLER_EVENTS } from '../../agent-api/operations/follow-what-happens'
import { EVENT_USES, type eventsDescribe, type eventsList } from '../../agent-api/operations/look-up-events'

type EventUse = (typeof EVENT_USES)[number]
type Filter = v.InferOutput<typeof eventsList.input>

/** Die Folge der Gruppen. Übersetzt nur, solange die Operationen und die Definitionen dieselben Gruppen nennen. */
const placeOf = (group: EventGroup): number => (EVENT_GROUPS satisfies readonly EventGroup[]).indexOf(group)

/** Woher der Katalog weiß, was gerade läuft. */
export interface EventSources {
  /** Gehört das Ereignis des Kerns oder einer Kern-Erweiterung gerade dazu? */
  accepts(event: { readonly name: string }): boolean
  /** Die Manifeste der Nutzer-Erweiterungen, die für den Aufrufer laufen. */
  manifests: readonly ExtensionManifest[]
  /** Welche Verwendungen es für den Aufrufer gibt (`usesFor`). */
  uses: readonly EventUse[]
}

/** Der Bereich eines Ereignisses: sein Name ohne den letzten Teil (`ticket`, `ext.word-count`). */
export const areaOf = (name: string): string => name.slice(0, name.lastIndexOf('.'))

/** Mit welcher Operation man ein Ereignis so verwendet. */
const USE_OPERATIONS: Readonly<Record<EventUse, string>> = {
  subscribe: 'events.subscribe',
  wake: 'chat.subscribe',
  autopilot: 'autopilots.propose'
}

/** Die Verwendungen eines Aufrufers: die, deren Operation es für ihn gibt. `chat.subscribe` haben nur eigene Läufe. */
export const usesFor = (available: OperationCatalog): EventUse[] =>
  EVENT_USES.filter((use) => available.some(({ id }) => id === USE_OPERATIONS[use]))

/**
 * Wofür dieser Aufrufer es verwenden kann, nach denselben Regeln wie dort geprüft wird: `events.subscribe` nimmt die
 * freigegebenen Arten, `chat.subscribe` und `autopilots.propose` jedes Ereignis des Katalogs, dessen Erweiterung läuft;
 * eigene Ereignisse der Nutzer-Erweiterungen nimmt keines. Ob sie läuft, entscheidet schon die Aufnahme in den Katalog.
 */
function usesOf(name: string, uses: readonly EventUse[]): EventUse[] {
  if (!isCoreName(name)) return []
  return uses.filter((use) => use !== 'subscribe' || CALLER_EVENTS.includes(name))
}

/** Je Verwendung die Felder, von denen `where` eines nennen muss, aus der Regel, die dort prüft (`requiredFields`). */
function requiredBy(name: string, uses: readonly EventUse[]) {
  const wake = uses.includes('wake') ? requiredFields(name, 'chat') : undefined
  const autopilot = uses.includes('autopilot') ? requiredFields(name, 'autopilot') : undefined
  if (!wake && !autopilot) return undefined
  return { ...(wake && { wake: [...wake] }), ...(autopilot && { autopilot: [...autopilot] }) }
}

/** Die Felder der Nutzlast mit ihrem Schema. */
const entriesOf = ({ payload }: CoreEventEntry) => asObject(asObject(payload)['entries'])

/** `events.subscribe` liefert nur, was den Ordner des Aufrufers nennt (`src/main/agent-api/events/handlers.ts`). */
const NEVER_SENT =
  'events.subscribe accepts this event but never sends it, because its payload names no environment. ' +
  'chat.subscribe and autopilots hear it, from every project.'

/** Die Folge des Katalogs: Gruppe, Bereich, Name. */
function inCatalogOrder<E extends Pick<CoreEventEntry, 'name' | 'group'>>(events: readonly E[]): E[] {
  const compare = (one: string, other: string) => (one < other ? -1 : one > other ? 1 : 0)
  return events.toSorted(
    (one, other) =>
      placeOf(one.group) - placeOf(other.group) ||
      compare(areaOf(one.name), areaOf(other.name)) ||
      compare(one.name, other.name)
  )
}

const running = ({ accepts, manifests }: EventSources): CoreEventEntry[] => [
  ...coreEvents.filter(accepts),
  ...manifests.flatMap(manifestEvents)
]

function fits({ name, group, summary }: CoreEventEntry, filter: Filter, uses: readonly EventUse[]): boolean {
  const text = `${name} ${summary}`.toLowerCase()
  return (
    (filter.group === undefined || group === filter.group) &&
    (filter.area === undefined || areaOf(name) === filter.area) &&
    (filter.use === undefined || usesOf(name, uses).includes(filter.use)) &&
    (filter.query ?? '')
      .toLowerCase()
      .split(/\s+/)
      .every((word) => text.includes(word))
  )
}

/** Die Abschnitte einer schon geordneten Liste, in ihrer Folge. */
const sections = <Key extends string>(events: readonly CoreEventEntry[], keyOf: (event: CoreEventEntry) => Key) =>
  [...new Set(events.map(keyOf))].map((key) => [key, events.filter((event) => keyOf(event) === key)] as const)

/** Die Antwort von `events.list`. */
export function listEvents(sources: EventSources, filter: Filter = {}): v.InferOutput<typeof eventsList.output> {
  const events = inCatalogOrder(running(sources).filter((entry) => fits(entry, filter, sources.uses)))
  const groups = sections(events, ({ group }) => group).map(([group, members]) => ({
    group,
    areas: sections(members, ({ name }) => areaOf(name)).map(([area, entries]) => ({
      area,
      events: entries.map(({ name, summary }) => ({ name, summary, use: usesOf(name, sources.uses) }))
    }))
  }))
  return { groups }
}

/** Die Antwort von `events.describe`; ohne ein solches Ereignis im Katalog von jetzt keine. */
export function describeEvent(
  sources: EventSources,
  name: string
): v.InferOutput<typeof eventsDescribe.output> | undefined {
  const entry = running(sources).find((one) => one.name === name)
  if (!entry) return undefined
  const { group, summary, example } = entry
  // Ein eigenes Ereignis prüft der Kern beim Senden strenger als sein Eintrag; es gilt dieselbe Form wie in `list_events`.
  const own = ownEventCatalog(sources.manifests).find((one) => one.name === name)
  const { $schema: _, ...payload } = own?.payload ?? toJson(entry.payload)
  const use = usesOf(name, sources.uses)
  const requires = requiredBy(name, use)
  const fields = entriesOf(entry)
  return {
    ...{ name, group, area: areaOf(name), owner: own?.extension ?? eventOwner(name) ?? 'core', summary, use },
    ...(use.includes('subscribe') && !('environment' in fields) && { note: NEVER_SENT }),
    payload,
    example: { ...example },
    fields: shownFields(filterFieldsOf(fields)),
    ...(requires && { requires })
  }
}
