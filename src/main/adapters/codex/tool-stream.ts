import * as v from 'valibot'
import { actionId, type tool } from '../../../shared/sessions/native-values'
import { capturedOutput, toolEvents } from './tool-event'

type Tool = v.InferOutput<typeof tool>
type Live = { tool: Tool; raw: string; timer?: ReturnType<typeof setTimeout> }
const fragment = v.object({ itemId: actionId, delta: v.pipe(v.string(), v.nonEmpty()) })

// Ein Lauf besitzt die Zuordnung. Erst der Abschluss bestätigt Status und Rückgabewert.
export function createToolStream(emit: (value: Tool) => void) {
  const running = new Map<string, Live>()
  function send(item: Tool) {
    emit({ ...item, observedAt: Date.now() })
  }
  function start(value: unknown) {
    for (const item of toolEvents(value)) {
      if (item.action === 'file') {
        send({ ...item, status: 'running', provenance: 'proposal' })
      } else if (!running.has(item.actionId)) {
        const command: Tool = { ...item, status: 'running' }
        delete command.exitCode
        delete command.output
        delete command.durationMs
        running.set(item.actionId, { tool: command, raw: '' })
        send(command)
      }
    }
  }
  function delta(value: unknown) {
    const read = v.safeParse(fragment, value)
    if (!read.success) return
    const entry = running.get(read.output.itemId)
    if (!entry || entry.raw.length > 65536) return
    const first = !entry.raw
    entry.raw = (entry.raw + read.output.delta).slice(0, 65537)
    const update = () => {
      delete entry.timer
      send({ ...entry.tool, output: capturedOutput(entry.raw) })
    }
    if (first) update()
    else entry.timer ??= setTimeout(update, 120)
  }
  function complete(value: unknown) {
    for (const item of toolEvents(value)) {
      const entry = running.get(item.actionId)
      if (entry && item.action === 'command') {
        clearTimeout(entry.timer)
        running.delete(item.actionId)
        if (!item.output && entry.raw) item.output = capturedOutput(entry.raw)
        send({ ...entry.tool, ...item })
      } else send(item)
    }
  }
  function end(interrupted: boolean) {
    for (const entry of running.values()) {
      clearTimeout(entry.timer)
      send({
        ...entry.tool,
        status: interrupted ? 'interrupted' : 'unknown',
        ...(entry.raw ? { output: capturedOutput(entry.raw) } : {})
      })
    }
    running.clear()
  }
  return { start, delta, complete, end }
}
