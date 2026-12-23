/**
 * Die lokale Tür der Agenten-API (agenten-zugriff/16, ADR 0034, Nachtrag zu ADR 0024): was eine Zeile der CLI
 * bedeutet. Zuerst die Fassung (eine andere Hauptnummer ergibt `api-version-mismatch`), dann der Rahmen
 * (`invalid-input`), dann der Aufrufer aus den vorgelegten Tokens (Ticket 15, Weg `cli`) und zuletzt das Tor, das
 * Operation, Eingabe, Ziel und Zugriff prüft. Die Tür spricht nur den Katalog, nie den internen Vertrag.
 *
 * `folder` aus dem Rahmen ändert die Umgebung des Aufrufers nicht; die kommt aus dem Token. Kein Token erscheint in
 * einer Antwort. Die Tür wirft nie.
 */
import type { Caller } from '../../shared/agent-api/caller'
import { doorReplyOf, readDoorRequest, refusedReply, type DoorReply } from '../../shared/agent-api/door-frames'
import type { PresentedTokens } from './callers'
import type { AgentApiGate, NoCaller } from './gate'

/** Der Aufrufer zu den Tokens einer Anfrage, oder `no-caller` bzw. `access-revoked`. */
export type DoorCallerOf = (tokens: PresentedTokens) => Caller | NoCaller

interface DoorParts {
  gate: Pick<AgentApiGate, 'answer'>
  callerOf: DoorCallerOf
}

/** Die Antwort der Tür auf eine Zeile. */
export function createAgentDoor(parts: DoorParts): (frame: unknown) => Promise<DoorReply> {
  return async (frame) => {
    const request = readDoorRequest(frame)
    if ('reason' in request) return refusedReply(request.reason)
    try {
      const caller = parts.callerOf({ agentToken: request.tokens.agent, clientToken: request.tokens.client })
      return doorReplyOf(await parts.gate.answer({ operation: request.operation, caller, input: request.input }))
    } catch {
      return refusedReply('operation-failed')
    }
  }
}
