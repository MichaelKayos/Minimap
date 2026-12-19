import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { display, type NativeEntry } from './native-store'
import type { SessionEventSource } from './session-events'

type Listener = (event: NativeEvent) => void
/**
 * Puffer und Zuhörer der Ereignisse einer nativen Session. Jeder neue Stand, über `advance` (`publish`) wie über
 * `refresh`, geht sofort an die Beobachtung von `session.*` (session-ereignisse/02); sie meldet nur echte Wechsel.
 */
export function nativeEvents(entry: NativeEntry, sessions?: Pick<SessionEventSource, 'watchNative'>) {
  // Nach `dispose` meldet nichts mehr, auch keine späte Antwort des Anbieters (`lost` nach dem Abbau).
  let watch = sessions?.watchNative(entry)
  const listeners = new Set<Listener>()
  const resets = new Set<(state: NativeSnapshot) => void>()
  const buffer: NativeEvent[] = []
  function subscribe(listener: Listener, reset?: (state: NativeSnapshot) => void) {
    listeners.add(listener)
    if (reset) resets.add(reset)
    return {
      dispose() {
        listeners.delete(listener)
        if (reset) resets.delete(reset)
      }
    }
  }
  function refresh(snapshot: NativeSnapshot) {
    entry.conversation.snapshot = snapshot
    watch?.changed()
    for (const listener of resets) listener(snapshot)
  }
  function replay(after: number) {
    const events = buffer.filter((event) => event.sequence > after)
    if (entry.conversation.snapshot.sequence - after !== events.length) return entry.conversation
    return { events }
  }
  function record(event: NativeEvent) {
    const interim =
      event.kind === 'context-usage' ||
      (event.kind === 'tool' && event.tool.status === 'running' && !!event.tool.output)
    if (!interim) entry.conversation.history.at(-1)?.events.push(display(event))
    buffer.push(event)
    if (buffer.length > 128) buffer.shift()
    return interim || event.kind === 'text-delta' || event.kind === 'thinking-delta'
  }
  return {
    subscribe,
    observed: () => listeners.size > 0,
    refresh,
    replay,
    record,
    reset() {
      buffer.length = 0
    },
    announce: () => watch?.announce(),
    publish(event: NativeEvent) {
      watch?.changed()
      for (const listener of listeners) listener(event)
    },
    dispose() {
      watch = undefined
      listeners.clear()
      resets.clear()
    }
  }
}
