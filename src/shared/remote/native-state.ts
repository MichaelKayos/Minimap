/** Der Stand eines nativen Chats, an den das Handy seine Eingaben bindet, und die Anfragen, die es beantworten kann. */
import { grantFor } from '../sessions/native-grants'
import { openRequests, type NativeEvent, type NativeSnapshot } from '../sessions/native-session'
import { contextView, selectedModel } from '../sessions/native-context-usage'
import { endingReasons, type RemoteContext, type RemoteEnding, type RemoteRequest } from './index'

/** Was der Session-Manager von einem Chat führt, soweit es hier zählt. */
interface Chat {
  snapshot: NativeSnapshot
  entry: { conversation: { history: readonly { events: readonly NativeEvent[] }[] } }
}

const BINDING: readonly NativeEvent['kind'][] = ['started', 'steered']

/**
 * Laufende Textausgabe entwertet eine Nachricht nicht, ein neuer Lauf oder eine Rückfrage schon. Eine Anfrage, die
 * Minimap selbst beantwortet, sieht niemand: Auch sie entwertet nichts (remote-control/56).
 */
export function messageVersion({ snapshot, entry }: Chat): number {
  if (snapshot.phase !== 'active') return snapshot.sequence
  const events = entry.conversation.history.at(-1)?.events ?? []
  const unseen = new Set(
    events.flatMap((event) => (event.kind === 'requested' && event.request.automatic ? event.request.requestId : []))
  )
  const last = events.findLast((event) => {
    if (event.kind === 'requested') return !event.request.automatic
    if (event.kind === 'resolved') return !unseen.has(event.requestId)
    return BINDING.includes(event.kind)
  })
  return last?.sequence ?? snapshot.sequence
}

/** Offene Anfragen und der laufende Lauf; keine, wenn sein Ende schon verlangt ist. */
export function runningState(state: NativeSnapshot): { runId?: string; requests?: RemoteRequest[] } {
  if (state.phase !== 'active' || state.control) return {}
  const { runId, config } = state
  const requests = openRequests(state).map(({ files: _files, automatic: _automatic, ...request }) => {
    const canApprove =
      config.profile === 'approval' &&
      (request.kind === 'file' || request.kind === 'tool' || (request.kind === 'command' && config.shell === true))
    return { ...request, runId, canApprove, forSession: canApprove && !!grantFor(request) }
  })
  return { runId, requests }
}

/** Wie voll der Kontext ist, wie ihn die Anzeige am Rechner liest; ohne Messung nichts. */
export function contextOf(state: NativeSnapshot): { context?: RemoteContext } {
  const usage = state.contextUsage
  const view = contextView(usage, selectedModel(state, undefined))
  if (view.used === undefined || view.limit === undefined) return {}
  const { used, limit, level } = view
  const fraction = usage?.origin === 'reported' ? used / limit : undefined
  return {
    context: { used, limit, level, current: view.state !== 'last-known', ...(fraction !== undefined && { fraction }) }
  }
}

/** Wie der letzte Auftrag endete, wenn nicht wie gewünscht; solange einer läuft, nichts. */
export function endingOf({ phase, lastRun }: NativeSnapshot): RemoteEnding | undefined {
  if (phase === 'active' || !lastRun || lastRun.result.kind === 'completed') return undefined
  const { result } = lastRun
  if (result.kind !== 'failed') return { kind: result.kind }
  const reason = endingReasons.find((known) => known === result.reason)
  return { kind: 'failed', ...(reason && { reason }) }
}
