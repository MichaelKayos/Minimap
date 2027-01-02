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
  // Nur sichtbare Aktionen messen. Textstücke und Überlegungen erzeugen keine Zeitreihe.
  function remember(event: NativeEvent) {
    const turn = entry.conversation.history.at(-1)
    if (!turn) return
    const previous = turn.events.at(-1)
    turn.events.push(display(event))
    if (event.kind === 'text-delta' && previous?.kind !== 'text-delta') {
      const times = (turn.observed ??= {})
      times[event.sequence] = Date.now()
    }
    if (
      ![
        'started',
        'completed',
        'interrupted',
        'failed',
        'tool',
        'requested',
        'resolved',
        'steered',
        'block',
        'compacted'
      ].includes(event.kind)
    )
      return
    const observed = (turn.observed ??= {})
    observed[event.sequence] = Date.now()
  }
  function record(event: NativeEvent) {
    const interim =
      event.kind === 'context-usage' ||
      (event.kind === 'tool' && event.tool.status === 'running' && !!event.tool.output)
    if (!interim) remember(event)
    buffer.push(event)
    if (buffer.length > 128) buffer.shift()
    return interim || event.kind === 'text-delta' || event.kind === 'reasoning'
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

/** Gehört nicht zum erwarteten oder laufenden Auftrag, oder der verbindet sich gerade neu. */
export function strays(event: NativeEvent, state: NativeSnapshot, expected: string | undefined): boolean {
  if (event.kind === 'started' && event.runId !== expected) return true
  if (state.phase !== 'active') return false
  return ('runId' in event && event.runId !== state.runId) || state.control === 'reconnecting'
}
