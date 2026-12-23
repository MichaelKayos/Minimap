/**
 * Ersatz für den Port „Lokale Tür“ (agenten-zugriff/16): Host und Client im Speicher. Eine Zeile geht wie über die
 * Pipe als JSON-Text hin und zurück; ohne offene Tür antwortet der Client `app-not-running`. `failOpen` lässt das
 * nächste Öffnen scheitern.
 */
import type { AgentDoorClosedReason } from '../../src/shared/agent-api/door-state'
import type { AgentDoorAnswer, AgentDoorClient, AgentDoorHost } from '../../src/main/ports/agent-api-door'

export interface MemoryAgentDoor {
  host: AgentDoorHost
  client: AgentDoorClient
  /** Ist die Tür gerade offen? */
  isOpen(): boolean
  failOpen: AgentDoorClosedReason | undefined
}

const asLine = (value: unknown): unknown => {
  try {
    return JSON.parse(JSON.stringify(value)) as unknown
  } catch {
    return undefined
  }
}

/** `address`: die Adresse des Ersatzes, schon vor dem Öffnen bekannt wie beim Adapter. */
export function memoryAgentDoor(address = 'memory-door-1'): MemoryAgentDoor {
  let open: { answer: AgentDoorAnswer; address: string } | undefined
  let queue = Promise.resolve()
  const door: MemoryAgentDoor = {
    failOpen: undefined,
    isOpen: () => open !== undefined,
    host: {
      address,
      async open(answer) {
        if (door.failOpen) return { reason: door.failOpen }
        const mine = { answer, address }
        open = mine
        return {
          address: mine.address,
          dispose() {
            if (open === mine) open = undefined
          }
        }
      }
    },
    client: {
      ask(frame) {
        const current = open
        if (!current) return Promise.resolve({ reason: 'app-not-running' })
        const asked = queue.then(async () => ({ reply: asLine(await current.answer(asLine(frame))) }))
        queue = asked.then(() => undefined)
        return asked
      }
    }
  }
  return door
}
