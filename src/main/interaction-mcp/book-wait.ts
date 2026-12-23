/**
 * Das Warten von wait_for_response am Buch (`book-controller.ts`): auf die
 * nächste Änderung, das Ende der Frist oder den Abbruch, was zuerst kommt.
 * Beginn und Antwort jedes Wartens gehen an `onWait` (agent-driven-interactions/22, Q94).
 */
import { waitDeadline, waitStep, type InteractionView } from '../../shared/interactions/delivery'
import type { InteractionId } from '../../shared/interactions/ids'
import type { Interaction, Owner } from '../../shared/interactions/interaction'
import type { Refusal } from '../../shared/interactions/reasons'
import type { InteractionAnswer, InteractionWait } from '../ports/interaction-controller'

type Announce = (kind: InteractionWait['kind'], interaction: Interaction) => void

/** Die Empfänger der Wartemeldungen; `announcer` bindet den Besitzer aus dem Grant. */
export function waitListeners() {
  const listeners = new Set<(wait: InteractionWait) => void>()
  return {
    listen(listener: (wait: InteractionWait) => void): () => void {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    announcer:
      (caller: Owner): Announce =>
      (kind, interaction) => {
        for (const listener of [...listeners]) listener({ kind, caller, interaction })
      }
  }
}

interface WaitParts {
  now(): number
  own(): Interaction | Refusal
  offer(interaction: Interaction, view: InteractionView): InteractionAnswer
  watchers: Set<() => void>
  /** Offene Wartende je Interaktion: Sie erhalten ein neues Ereignis sofort. */
  waiting: Map<InteractionId, number>
  announce: Announce
}

interface WaitCall {
  id: InteractionId
  afterSequence: number
  waitMs: number
  signal: AbortSignal
}

/**
 * wait_for_response: höchstens `waitMs`. Ein Abbruch endet wie das Ende der
 * Frist mit `pending` und unverändertem Cursor; nichts am Buch ändert sich.
 */
export async function waitOnBook(
  parts: WaitParts,
  { id, afterSequence, waitMs, signal }: WaitCall
): Promise<InteractionAnswer> {
  const { waiting } = parts
  const deadline = waitDeadline(parts.now(), waitMs)
  let announced = false
  for (;;) {
    const interaction = parts.own()
    if ('reason' in interaction) return interaction
    const now = signal.aborted ? deadline : parts.now()
    const step = waitStep(interaction, afterSequence, { now, deadline })
    if ('reason' in step) return step
    if (step.kind !== 'waiting') {
      if (step.view.event) parts.announce('answered', interaction)
      return parts.offer(interaction, step.view)
    }
    if (!announced) parts.announce('waiting', interaction)
    announced = true
    waiting.set(id, (waiting.get(id) ?? 0) + 1)
    await nextChange(parts.watchers, deadline - now, signal).finally(() => {
      const left = (waiting.get(id) ?? 1) - 1
      if (left > 0) waiting.set(id, left)
      else waiting.delete(id)
    })
  }
}

function nextChange(watchers: Set<() => void>, ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    const finish = () => {
      clearTimeout(timer)
      watchers.delete(finish)
      signal.removeEventListener('abort', finish)
      done()
    }
    const timer = setTimeout(finish, Math.max(ms, 0))
    watchers.add(finish)
    signal.addEventListener('abort', finish, { once: true })
  })
}
