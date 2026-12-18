import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { display, type NativeEntry } from './native-store'

type Listener = (event: NativeEvent) => void
export function nativeEvents(entry: NativeEntry) {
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
    return interim || event.kind === 'text-delta'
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
    publish(event: NativeEvent) {
      for (const listener of listeners) listener(event)
    },
    dispose() {
      listeners.clear()
      resets.clear()
    }
  }
}
