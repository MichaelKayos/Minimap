/**
 * Ein Ausgang des Sinks für Abonnenten im Hauptprozess selbst (architecture/124): die Haupt-Teile der
 * Kern-Erweiterungen (`PluginScope.events` in `ipc/plugins/define.ts`). Sie brauchen keine Verbindung, keine Quittung
 * und keinen Gegendruck: Jeder Handler bekommt das Ereignis in derselben Runde, in der Folge des Sinks, gefiltert mit
 * `where` wie die Abos der Verbindungen. Wirft ein Handler, bekommen die übrigen es trotzdem. Meldet ein Handler
 * selbst ein Ereignis (etwa ein Workflow, architecture/129), kommt es erst nach dem laufenden an alle: Die Folge bleibt
 * die des Sinks.
 */
import type { CoreEvent } from '../../shared/contract/events'
import { onceVia, type EventsApi, type OnOptions } from '../../shared/contract/events/subscribe'
import { matchesWhere, type WhereData } from '../../shared/contract/events/where'
import type { EventOutlet } from '../ports/event-sink'

/** Abonnieren im Hauptprozess, getippt wie `events.on` und `events.once` jeder Verbindung. */
export type LocalEvents = EventOutlet &
  Pick<EventsApi, 'on' | 'once'> & {
    /**
     * Jedes Ereignis, gleich welcher Name, auch `ext.<id>.*`, nach den Handlern von `on`: für die Workflow-Auslöser
     * (architecture/129), deren Namen aus gespeicherten Daten kommen und die den Cursor des neuesten brauchen.
     */
    every(handler: (event: CoreEvent) => void): () => void
  }

interface Listener {
  readonly name: string
  readonly where: WhereData | undefined
  readonly handler: (event: CoreEvent) => void
}

export function localEvents(log: (operation: string, error: unknown) => void): LocalEvents {
  const listeners = new Set<Listener>()
  const everyone = new Set<(event: CoreEvent) => void>()
  /** Was ankam, während ein Handler lief: der Reihe nach danach. */
  const queue: CoreEvent[] = []
  let draining = false
  function call(handler: (event: CoreEvent) => void, event: CoreEvent): void {
    try {
      handler(event)
    } catch (error) {
      log(`Ereignis ${event.name} im Hauptprozess`, error)
    }
  }
  function dispatch(event: CoreEvent): void {
    for (const listener of [...listeners]) {
      if (listener.name === event.name && matchesWhere(event.payload, listener.where)) call(listener.handler, event)
    }
    for (const handler of [...everyone]) call(handler, event)
  }
  function on(name: string, handler: (event: CoreEvent) => void, options?: OnOptions<unknown>): () => void {
    const listener: Listener = { name, handler, where: options?.where as WhereData | undefined }
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  return {
    on: on as EventsApi['on'],
    once: onceVia(on as EventsApi['on']),
    every(handler) {
      everyone.add(handler)
      return () => void everyone.delete(handler)
    },
    deliver(event) {
      queue.push(event)
      if (draining) return
      draining = true
      try {
        for (let next = queue.shift(); next; next = queue.shift()) dispatch(next)
      } finally {
        draining = false
      }
    }
  }
}
