import type { AbsolutePath } from '../../shared/brands'
import type { DiagnosticEvent, ExtensionSample } from '../../shared/diagnostics/extension'
import { startOperationTrace } from './operation-trace'

// Getrennte Kontingente je Haupt-Teil. Keine Nutzlast, kein Pfad im Messwert und kein Einfluss auf Kernspannen.
export function createExtensionTraces(now: () => number, wallTime: () => number) {
  const recent: { root: AbsolutePath | undefined; sample: ExtensionSample }[] = []
  let generation = 0
  function open(extension: string, root: AbsolutePath | undefined, names: readonly string[]) {
    const instance = ++generation
    const active = new Map<number, ReturnType<typeof startOperationTrace<string>>>()
    const allowed = new Set(names)
    let live = true
    let windowStart = now()
    let count = 0
    function begin(span: number, operation: string) {
      if (!allowed.has(operation) || active.has(span) || active.size >= 16) return
      const time = now()
      if (time - windowStart >= 60000) {
        windowStart = time
        count = 0
      }
      if (count >= 60) return
      count++
      const trace = startOperationTrace<string>(
        {
          source: 'extension',
          accepts: (name) => allowed.has(name),
          requestId: () => undefined,
          now,
          wallTime,
          missing: () => {},
          release: () => {
            active.delete(span)
          },
          append({ traceId, timestamp, durationMs, outcome }) {
            if (outcome === 'unavailable') return
            recent.push({
              root,
              sample: { extension, generation: instance, operation, traceId, timestamp, durationMs, outcome }
            })
            if (recent.length > 256) recent.shift()
          }
        },
        operation
      )
      active.set(span, trace)
    }
    return {
      receive(event: DiagnosticEvent) {
        if (!live) return
        if (event.phase === 'begin') begin(event.span, event.operation)
        else active.get(event.span)?.finish(event.outcome)
      },
      dispose() {
        live = false
        for (const trace of active.values()) trace.finish('aborted')
        active.clear()
      }
    }
  }
  return {
    open,
    read(root?: AbsolutePath) {
      return recent
        .filter((item) => item.root === undefined || item.root === root)
        .slice(-64)
        .map((item) => ({ ...item.sample }))
    }
  }
}
export type ExtensionTraces = ReturnType<typeof createExtensionTraces>
