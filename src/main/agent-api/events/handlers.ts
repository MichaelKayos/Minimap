/**
 * Die Handler von `events.list` und `events.describe` (agenten-zugriff/79, `src/shared/contract/events/catalog.ts`) und
 * der von `events.subscribe` (agenten-zugriff/42): die Ereignisse des Ordners des Aufrufers aus dem Sink des
 * Hauptprozesses, ohne Fenster und ohne Verbindung. Verpasstes liest er aus dem Journal nach.
 *
 * Ein Aufrufer bekommt ein Ereignis nur, wenn der Katalog die Art freigibt (`CALLER_EVENTS`), die Nutzlast genau seinen
 * Ordner nennt, ihre Erweiterung läuft und nichts darin aus Minimaps Datenordner kommt. Die Kennungen haben dadurch
 * Lücken; sie sagen nur, dass etwas geschah.
 */
import type { eventsSubscribe } from '../../../shared/agent-api/operations/follow-what-happens'
import { CALLER_EVENTS } from '../../../shared/agent-api/operations/follow-what-happens'
import type { Caller } from '../../../shared/agent-api/caller'
import { describeEvent, listEvents, usesFor, type EventSources } from '../../../shared/contract/events/catalog'
import type { eventsDescribe, eventsList } from '../../../shared/agent-api/operations/look-up-events'
import type { AbsolutePath, EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import { asObject } from '../../../shared/util/as-object'
import type { PathCaller } from '../../ports/data-folder'
import type { EventJournal } from '../../ports/event-journal'
import type { CatalogHandlerParts } from '../catalog/handlers'
import { callerScope, type OperationHandler, type StreamHandler } from '../gate'
import type { StreamSource } from '../operation-stream'

/** Woher die Ereignisse kommen (`eventFeed` im Zusammenbau). */
interface EventFeed {
  journal: Pick<EventJournal, 'since'>
  /** Jedes Ereignis des Sinks, nachdem es im Journal steht (`LocalEvents.every`). */
  every(listener: (event: CoreEvent) => void): () => void
  /** Das neueste Ereignis seit dem Start. */
  latest(): EventId | undefined
  /** Gehört es gerade zum Katalog: Ein Ereignis einer abgeschalteten Erweiterung nicht. */
  accepts(event: Pick<CoreEvent, 'name'>): boolean
  /** Die Manifeste der Nutzer-Erweiterungen, die in dieser Umgebung laufen: nie die eines anderen Projekts. */
  manifests(environment: AbsolutePath): EventSources['manifests']
  /** Nennt ein Ereignis etwas, das für diesen Aufrufer zu ist (`closedEvents`)? Je Durchgang eine neue Frage. */
  closedFor(caller: PathCaller): (event: CoreEvent) => Promise<boolean>
  platform: PathPlatform
}

export interface EventHandlerParts {
  /** Ohne gibt es weder Strom noch Katalog (`operation-failed`); nur Tests anderer Handler lassen es weg. */
  events?: EventFeed | undefined
  /** Was ein Aufrufer sieht: Danach richtet sich, welche Verwendungen der Katalog ihm nennt. */
  catalog: CatalogHandlerParts['catalog']
}

type Source = StreamSource<{ cursor: EventId | null; events: ReturnType<typeof shown>[] }, ReturnType<typeof shown>>

/** Die Nummer einer Kennung `<start>:<nummer>`; ohne Kennung 0. */
const numberOf = (id: EventId | undefined): number => (id === undefined ? 0 : Number(id.slice(id.indexOf(':') + 1)))
const startOf = (id: EventId | undefined): string | undefined => id?.slice(0, id.indexOf(':'))

const shown = ({ id, name, at, payload }: CoreEvent) => ({ id, name, at, payload: asObject(payload) })

export function eventHandlers({ events, catalog }: EventHandlerParts) {
  function sourceFor(
    { journal, every, latest, accepts, closedFor, platform }: EventFeed,
    caller: PathCaller,
    environment: AbsolutePath,
    { names, after }: { names?: readonly string[] | undefined; after?: EventId | undefined }
  ): Source {
    const wanted = new Set<string>(names ?? CALLER_EVENTS)
    /** Was ohne Nachsehen feststeht. */
    const mine = (event: CoreEvent): boolean => {
      const folder = asObject(event.payload)['environment']
      return (
        wanted.has(event.name) &&
        typeof folder === 'string' &&
        sameFolder(folder, environment, platform) &&
        accepts(event)
      )
    }
    /** Nur die erste Momentaufnahme holt nach: Später weiß nur der Leser, was er schon hat. */
    let from = after

    async function missedSince(cursor: EventId, until: EventId | undefined) {
      const closed = closedFor(caller)
      const page = await journal.since(cursor, async (event) => {
        // Was erst nach dem Stand geschah, kommt als Änderung.
        const later = startOf(event.id) === startOf(latest()) && numberOf(event.id) > numberOf(until)
        return !later && mine(event) && !(await closed(event))
      })
      return 'reason' in page || page.more ? undefined : page.events.map(shown)
    }

    return {
      async snapshot() {
        const until = latest()
        const cursor = from
        from = undefined
        const stand = { seq: numberOf(until), value: { cursor: until ?? null, events: [] } }
        if (cursor === undefined) return stand
        const missed = await missedSince(cursor, until)
        return missed ? { ...stand, value: { ...stand.value, events: missed } } : { ...stand, missed: true }
      },
      subscribe(listener) {
        // Eine nach der anderen: Die Frage an den Datenordner wartet, die Folge des Sinks bleibt.
        let turn = Promise.resolve()
        let over = false
        const stop = every((event) => {
          if (!mine(event)) return
          turn = turn
            .then(async () => {
              const closed = await closedFor(caller)(event)
              if (!closed && !over) listener({ seq: numberOf(event.id), value: shown(event) })
            })
            // Lässt sich die Frage nicht beantworten, bleibt das Ereignis weg.
            .catch(() => undefined)
        })
        return {
          dispose() {
            over = true
            stop()
          }
        }
      }
    }
  }

  const subscribe: StreamHandler<typeof eventsSubscribe> = {
    scope: callerScope,
    open: async ({ caller, scope: { environment }, input }) =>
      events ? sourceFor(events, caller, environment, input) : { reason: 'operation-failed' }
  }
  const sourcesOf = ({ accepts, manifests }: EventFeed, caller: Caller, environment: AbsolutePath): EventSources => ({
    accepts,
    manifests: manifests(environment),
    uses: usesFor(catalog.available(caller))
  })
  const list: OperationHandler<typeof eventsList> = {
    scope: callerScope,
    run: async ({ caller, scope: { environment }, input }) =>
      events
        ? { ok: true, value: listEvents(sourcesOf(events, caller, environment), input) }
        : { reason: 'operation-failed' }
  }
  const describe: OperationHandler<typeof eventsDescribe> = {
    scope: callerScope,
    async run({ caller, scope: { environment }, input }) {
      if (!events) return { reason: 'operation-failed' }
      const value = describeEvent(sourcesOf(events, caller, environment), input.name)
      return value ? { ok: true, value } : { reason: 'not-found' }
    }
  }
  return { 'events.subscribe': subscribe, 'events.list': list, 'events.describe': describe } as const
}
