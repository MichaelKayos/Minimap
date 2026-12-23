/**
 * Konformitätssuite für den Port „Lokale Tür“ (agenten-zugriff/16): was Host und Client zusagen, der Adapter mit
 * Pipe oder Socket (`src/main/adapters/agent-api-door/`) wie der Ersatz `memoryAgentDoor` aus
 * `tests/fakes/agent-door.ts`. Eine Umsetzung bringt eine Fabrik mit, die einen Host und einen Client zu ihm liefert,
 * noch ohne offene Tür.
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { AgentDoorClient, AgentDoorHost, AgentDoorListener } from '../../src/main/ports/agent-api-door'

export interface DoorPair {
  host: AgentDoorHost
  client: AgentDoorClient
}

export function agentDoorConformance(name: string, open: () => Promise<DoorPair> | DoorPair) {
  describe(`AgentDoor: ${name}`, () => {
    const listeners: AgentDoorListener[] = []
    afterEach(() => {
      for (const listener of listeners.splice(0)) listener.dispose()
    })

    async function opened(answer: (frame: unknown) => Promise<object>) {
      const pair = await open()
      const listener = await pair.host.open(answer)
      if ('reason' in listener) throw new Error('Tür nicht offen')
      listeners.push(listener)
      return { ...pair, listener }
    }

    it('ohne offene Tür antwortet der Client sofort app-not-running', async () => {
      const { client } = await open()
      expect(await client.ask({ hello: 1 })).toEqual({ reason: 'app-not-running' })
    })

    it('gibt die Zeile als Objekt an die Tür und deren Antwort zurück', async () => {
      const { client } = await opened(async (frame) => ({ seen: frame }))
      expect(await client.ask({ operation: 'demo.echo', input: { text: 'ä' } })).toEqual({
        reply: { seen: { operation: 'demo.echo', input: { text: 'ä' } } }
      })
    })

    it('beantwortet Anfragen nacheinander, jede mit ihrer Antwort', async () => {
      let count = 0
      const { client } = await opened(async () => ({ count: ++count }))
      expect(await client.ask({})).toEqual({ reply: { count: 1 } })
      expect(await client.ask({})).toEqual({ reply: { count: 2 } })
    })

    it('nennt eine Adresse, schon vor dem Öffnen dieselbe', async () => {
      const { host, listener } = await opened(async () => ({}))
      expect(listener.address).not.toBe('')
      expect(listener.address).toBe(host.address)
    })

    it('nach dispose antwortet der Client app-not-running', async () => {
      const { client, listener } = await opened(async () => ({}))
      listener.dispose()
      expect(await client.ask({})).toEqual({ reason: 'app-not-running' })
    })
  })
}
