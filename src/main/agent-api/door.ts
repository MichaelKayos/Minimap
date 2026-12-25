/**
 * Die lokale Tür der Agenten-API (agenten-zugriff/16, ADR 0034, Nachtrag zu ADR 0024): was eine Zeile der CLI
 * bedeutet. Zuerst die Fassung (eine andere Hauptnummer ergibt `api-version-mismatch`), dann der Rahmen
 * (`invalid-input`), dann der Aufrufer aus den vorgelegten Tokens (Ticket 15, Weg `cli`) und zuletzt das Tor, das
 * Operation, Eingabe, Ziel und Zugriff prüft. Die Tür spricht nur den Katalog, nie den internen Vertrag.
 *
 * `folder` aus dem Rahmen ändert die Umgebung des Aufrufers nicht; die kommt aus dem Token. Das Tor vergleicht ihn
 * nur mit den Ordnern eines Tokens mit Lauf (agenten-zugriff/25). Kein Token erscheint in
 * einer Antwort. Die Tür wirft nie.
 */
import { doorReplyOf, readDoorRequest, refusedReply, type DoorReply } from '../../shared/agent-api/door-frames'
import { idsOf, LIST_WAIT_MS, sameList } from '../../shared/agent-api/door-list'
import type { PresentedTokens } from './callers'
import type { AgentApiGate, NoCaller, RecognizedCaller } from './gate'

/** Der Aufrufer zu den Tokens einer Anfrage, oder `no-caller` bzw. `access-revoked`. */
export type DoorCallerOf = (tokens: PresentedTokens) => RecognizedCaller | NoCaller

interface DoorParts {
  gate: Pick<AgentApiGate, 'answer' | 'available' | 'onAvailableChange' | 'instructions'>
  callerOf: DoorCallerOf
}

/** Die Antwort der Tür auf eine Zeile. */
export function createAgentDoor(parts: DoorParts): (frame: unknown, signal?: AbortSignal) => Promise<DoorReply> {
  /** Die Operationen des Aufrufers; mit `known` erst, wenn sie davon abweichen, spätestens nach `LIST_WAIT_MS`. */
  async function offered(caller: RecognizedCaller | NoCaller, known?: readonly string[], signal?: AbortSignal) {
    const now = () => idsOf(parts.gate.available(caller))
    if (known && sameList(now(), known) && !signal?.aborted) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, LIST_WAIT_MS)
        const watched = parts.gate.onAvailableChange(() => {
          if (!sameList(now(), known)) done()
        })
        signal?.addEventListener('abort', done, { once: true })
        function done(): void {
          clearTimeout(timer)
          watched.dispose()
          signal?.removeEventListener('abort', done)
          resolve()
        }
      })
    }
    const instructions = parts.gate.instructions(caller)
    return doorReplyOf({ ok: true, value: { operations: now(), ...(instructions && { instructions }) } })
  }
  return async (frame, signal) => {
    const request = readDoorRequest(frame)
    if ('reason' in request) return refusedReply(request.reason)
    try {
      const caller = parts.callerOf({ agentToken: request.tokens.agent, clientToken: request.tokens.client })
      if ('list' in request) return await offered(caller, request.list.known, signal)
      const { operation, input, folder } = request
      return doorReplyOf(await parts.gate.answer({ operation, caller, input, folder, signal }))
    } catch {
      return refusedReply('operation-failed')
    }
  }
}
