/** Der Stand eines nativen Chats, an den das Handy seine Eingaben bindet, und die Anfragen, die es beantworten kann. */
import type { NativeEvent, NativeSnapshot } from '../sessions/native-session'
import type { RemoteRequest } from './index'

/** Was der Session-Manager von einem Chat führt, soweit es hier zählt. */
interface Chat {
  snapshot: NativeSnapshot
  entry: { conversation: { history: readonly { events: readonly NativeEvent[] }[] } }
}

const BINDING: readonly NativeEvent['kind'][] = ['started', 'steered', 'resolved', 'requested']

/** Laufende Textausgabe entwertet eine Nachricht nicht. Ein neuer Lauf oder eine Rückfrage schon. */
export function messageVersion({ snapshot, entry }: Chat): number {
  if (snapshot.phase !== 'active') return snapshot.sequence
  const last = entry.conversation.history.at(-1)?.events.findLast(({ kind }) => BINDING.includes(kind))
  return last?.sequence ?? snapshot.sequence
}

/** Offene Anfragen und der laufende Lauf; keine, wenn sein Ende schon verlangt ist. */
export function runningState(state: NativeSnapshot): { runId?: string; requests?: RemoteRequest[] } {
  if (state.phase !== 'active' || state.control) return {}
  const { runId, config, pending } = state
  const requests = pending.map((request) => ({
    ...request,
    runId,
    canApprove:
      config.profile === 'approval' &&
      (request.kind === 'file' || request.kind === 'tool' || (request.kind === 'command' && config.shell === true))
  }))
  return { runId, requests }
}
