import { createExtensionTraces } from './extension-traces'
import { observationSchema } from '../../shared/diagnostics/observation'
import { observe, startOperationTrace, type Sample } from './operation-trace'

const catalog = {
  'system-monitor': observationSchema.entries.operation.options,
  app: ['start']
} as const
type Source = keyof typeof catalog
type Operation<S extends Source> = (typeof catalog)[S][number]
type Trace<S extends Source> = ReturnType<typeof startOperationTrace<Operation<S>>>

/** Je Zusammenbau ein Speicher. Nur der Zusammenbau vergibt Zugänge, nie eine messende Quelle. */
export function createTraceStore(
  requestId: () => string | undefined = () => undefined,
  now = () => performance.now(),
  wallTime = () => Date.now()
) {
  const extensions = createExtensionTraces(now, wallTime)
  const samples: Sample[] = []
  let active = 0
  let dropped = 0
  let missing = 0

  function append(sample: Sample): void {
    if (samples.length === 256) {
      samples.shift()
      dropped++
    }
    samples.push(Object.freeze(sample))
  }

  function open<S extends Source>(source: S) {
    const known = typeof source === 'string' && Object.hasOwn(catalog, source)
    const allowed = new Set<string>(known ? catalog[source] : [])
    const accepts = (operation: string): boolean => allowed.has(operation)
    let live = known && active < 16
    if (live) active++
    const running = new Set<() => void>()

    function start(operation: Operation<S>, signal?: AbortSignal): Trace<S> {
      if (
        !live ||
        running.size >= 32 ||
        !accepts(operation) ||
        (signal !== undefined && !(signal instanceof AbortSignal))
      ) {
        missing++
        return startOperationTrace<Operation<S>>(undefined, operation)
      }
      function release(): void {
        running.delete(abort)
        signal?.removeEventListener('abort', abort)
      }
      function abort(): void {
        trace.finish('aborted')
      }
      const trace = startOperationTrace<Operation<S>>(
        { source, accepts, requestId, now, wallTime, append, missing: () => missing++, release },
        operation
      )
      running.add(abort)
      if (signal?.aborted) abort()
      else signal?.addEventListener('abort', abort, { once: true })
      return trace
    }

    function run<T>(operation: Operation<S>, work: (trace: Trace<S>) => T, signal?: AbortSignal): T {
      const trace = start(operation, signal)
      return observe(
        () => work(trace),
        (outcome) => trace.finish(outcome)
      )
    }

    function dispose(): void {
      if (!live) return
      live = false
      active--
      for (const abort of running) abort()
    }
    return { start, run, dispose }
  }

  return {
    open,
    extensions,
    ports: { openMonitor: () => ({ ...open('system-monitor'), extensionSamples: extensions.read }) },
    read: () => ({ samples: samples.slice(), active, dropped, missing })
  }
}

export type TracePorts = ReturnType<typeof createTraceStore>['ports']
export type MonitorAccess = ReturnType<TracePorts['openMonitor']>
