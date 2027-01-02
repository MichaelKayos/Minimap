import { sha256OfText } from '../adapters/node-hash'
import type { SessionStartReason } from '../../shared/agent-api/operations/manage-sessions'
import type { SessionCommands } from '../agent-api'
import type { AbsolutePath, SessionId } from '../../shared/brands'

type Start = SessionCommands['start']
type Pending = {
  command: string
  controller: AbortController
  waiting: number
  result: ReturnType<Start>
}
const conflict = { reason: 'conflict' } as const
const unavailable = { reason: 'unavailable' } as const

/** Der Start bleibt gültig, solange mindestens ein Aufrufer auf seine Antwort wartet. */
async function join(start: Pending, signal: AbortSignal) {
  start.waiting++
  const leave = () => {
    if (--start.waiting === 0) start.controller.abort()
  }
  signal.addEventListener('abort', leave, { once: true })
  try {
    const reply = await start.result
    return signal.aborted ? unavailable : reply
  } finally {
    signal.removeEventListener('abort', leave)
    if (!signal.aborted) start.waiting--
  }
}

/** Die Kennung ist am Tor an Aufrufer und Umgebung gebunden. Im Register und im ersten Auftrag steht nur der Hash. */
export function sessionStartRequests(
  launch: Start,
  previous: (
    root: AbsolutePath,
    matches: (id?: string) => boolean
  ) => { session: SessionId; command?: string | undefined; failure?: { reason: SessionStartReason } } | undefined
): Start {
  const running = new Map<string, Pending>()
  return async function start(root, input, signal, by) {
    if (signal.aborted) return unavailable
    if (!input.request) return launch(root, input, signal, by)
    const key = JSON.stringify([root, input.request])
    const prefix = input.request + '.'
    const command = prefix + sha256OfText(JSON.stringify(input))
    const current = running.get(key)
    if (current) {
      if (current.command !== command) return conflict
      if (!current.controller.signal.aborted) return join(current, signal)
      await current.result
      return start(root, input, signal, by)
    }
    const known = previous(root, (id) => id === input.request || !!id?.startsWith(prefix))
    if (known) {
      if (known.command !== command && known.command !== input.request) return conflict
      return known.failure ?? { ok: true, value: { session: known.session } }
    }
    const controller = new AbortController()
    const result = launch(root, { ...input, request: command }, controller.signal, by).finally(() =>
      running.delete(key)
    )
    const pending = { command, controller, waiting: 0, result }
    running.set(key, pending)
    return join(pending, signal)
  }
}
