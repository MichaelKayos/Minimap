import * as v from 'valibot'
import { identifier } from '../../../shared/sessions/native-values'
import type { OutputHooks } from './activities'

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const capacity = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const counts = {
  input_tokens: count,
  output_tokens: count,
  cache_read_input_tokens: v.nullish(count),
  cache_creation_input_tokens: v.nullish(count)
}
const iteration = v.object({ type: v.literal('message'), model: v.nullish(identifier), ...counts })
const iterations = v.nullish(v.array(v.unknown()))
const counters = v.object({ ...counts, iterations })
const delta = v.object({ ...counts, input_tokens: v.nullish(count), iterations })
const message = v.object({ model: identifier, usage: counters, stop_reason: v.nullish(v.string()) })
const main = v.object({
  parent_tool_use_id: v.optional(v.null()),
  agent_id: v.optional(v.null()),
  aborted: v.optional(v.literal(false))
})
const report = v.object({ context_usage: v.object({ total_tokens: count, raw_max_tokens: capacity }) })
const models = v.object({ modelUsage: v.record(v.string(), v.unknown()) })
const windowSize = v.object({ contextWindow: capacity })
const envelope = v.object({ message: v.unknown() })
const stream = v.object({
  event: v.object({ type: v.string(), message: v.optional(v.unknown()), usage: v.optional(v.unknown()) })
})
type Response = v.InferOutput<typeof message>

function measured(model: string, usage: v.InferOutput<typeof counters>) {
  const used =
    usage.input_tokens +
    usage.output_tokens +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0)
  if (Number.isSafeInteger(used)) return { model, used }
}

function latestStep({ model, usage }: Response) {
  // Bei mehreren Durchläufen ist die Summe aller Modellaufrufe kein Kontextstand.
  if (!usage.iterations?.length) return measured(model, usage)
  const step = v.safeParse(iteration, usage.iterations.at(-1))
  if (step.success) return measured(step.output.model ?? model, step.output)
}

function completed(start: Response, data: unknown): Response | undefined {
  const parsed = v.safeParse(delta, data)
  if (!parsed.success) return
  const update = parsed.output
  return {
    model: start.model,
    usage: {
      input_tokens: update.input_tokens ?? start.usage.input_tokens,
      output_tokens: update.output_tokens,
      cache_read_input_tokens: update.cache_read_input_tokens ?? start.usage.cache_read_input_tokens,
      cache_creation_input_tokens: update.cache_creation_input_tokens ?? start.usage.cache_creation_input_tokens,
      iterations: update.iterations
    }
  }
}

/** Der letzte Hauptaufruf bestimmt die Belegung, das Ergebnis liefert nur das Limit dieses Modells. */
export function contextUsage(
  notify: OutputHooks['usage'],
  compacted?: OutputHooks['compacted'],
  observe?: (type: string, data: unknown) => void
) {
  let pending: Response | undefined
  let final: Response | undefined
  function reset() {
    pending = undefined
    final = undefined
  }
  function compact(data: unknown) {
    if (!v.is(main, data)) return
    reset()
    compacted?.()
    notify?.(null)
  }
  function assistant(data: unknown) {
    if (!v.is(main, data)) return
    const direct = v.safeParse(report, data)
    if (direct.success) {
      reset()
      const { total_tokens, raw_max_tokens } = direct.output.context_usage
      notify?.({ used: total_tokens, limit: raw_max_tokens, origin: 'reported' })
      return
    }
    const frame = v.safeParse(envelope, data)
    if (!frame.success) return
    const parsed = v.safeParse(message, frame.output.message)
    if (!parsed.success) return
    // Bei einem Teilblock sind die Ausgabetokens noch vorläufig.
    if (parsed.output.stop_reason === null) pending = parsed.output
    else final = parsed.output
  }
  function partial(data: unknown) {
    if (!v.is(main, data)) return
    const parsed = v.safeParse(stream, data)
    if (!parsed.success) return
    const event = parsed.output.event
    observe?.(event.type, event.message)
    if (event.type === 'message_start') {
      reset()
      const initial = v.safeParse(message, event.message)
      if (initial.success) pending = initial.output
    } else if (event.type === 'message_delta' && pending) {
      final = completed(pending, event.usage)
    }
  }
  function result(data: unknown) {
    if (!final) return
    const reading = latestStep(final)
    const all = v.safeParse(models, data)
    if (!reading || !all.success) return
    const target = v.safeParse(windowSize, all.output.modelUsage[reading.model])
    // Aus letztem Modellaufruf und Fenster berechnet: eine Schätzung, kein Bericht.
    if (target.success) notify?.({ used: reading.used, limit: target.output.contextWindow, origin: 'estimated' })
  }
  return { assistant, partial, compact, result }
}
