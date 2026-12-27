/**
 * Ersatz für den Port „Lokale Tür“ (agenten-zugriff/16): Host und Client im Speicher. Eine Zeile geht wie über die
 * Pipe als JSON-Text hin und zurück; ohne offene Tür antwortet der Client `app-not-running`. `failOpen` lässt das
 * nächste Öffnen scheitern.
 *
 * Wie beim Adapter ist jede Frage eine eigene Verbindung (`doorConnection`), mit derselben Frist: Nach der Antwort,
 * nach der Frist und beim Abbruch schließt der Client sie, und ein offener Aufruf bricht ab (agenten-zugriff/30).
 */
import { doorAnswerWithin, doorConnection } from '../../src/shared/agent-api/door-connection'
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

type Asked = Awaited<ReturnType<AgentDoorClient['ask']>>

function exchange(
  answer: AgentDoorAnswer,
  frame: object,
  { signal, longestWaitMs }: NonNullable<Parameters<AgentDoorClient['ask']>[1]>
): Promise<Asked> {
  if (signal?.aborted) return Promise.resolve({ reason: 'no-answer' })
  const connection = doorConnection(answer)
  return new Promise((done) => {
    const finish = (asked: Asked) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', given)
      connection.closed()
      done(asked)
    }
    const given = () => finish({ reason: 'no-answer' })
    const timer = setTimeout(given, doorAnswerWithin(longestWaitMs))
    signal?.addEventListener('abort', given, { once: true })
    connection.receive(asLine(frame)).then((reply) => finish({ reply: asLine(reply) }), given)
  })
}

/** `address`: die Adresse des Ersatzes, schon vor dem Öffnen bekannt wie beim Adapter. */
export function memoryAgentDoor(address = 'memory-door-1'): MemoryAgentDoor {
  let open: { answer: AgentDoorAnswer; address: string } | undefined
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
      ask: (frame, options = {}) =>
        open ? exchange(open.answer, frame, options) : Promise.resolve({ reason: 'app-not-running' })
    }
  }
  return door
}
