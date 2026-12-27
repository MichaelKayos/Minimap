// Fremde MCP-Werkzeuge in der Schleife von Ollama (ollama-integration/11, G35): Die Anfrage zur Freigabe trägt den
// Fingerabdruck des Servereintrags, an dem eine Erlaubnis für die Session hängt.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createToolRegistry, foreignServers } from '@src/main/local-agent'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { fakeMcpClients } from '@tests/fakes/mcp-clients'
import { chatLines } from '@tests/fakes/ollama-server'
import {
  cleanUp,
  folders,
  local,
  newSession,
  provider,
  recorder,
  server,
  startInput
} from '../adapters/ollama/ollama-harness'

afterEach(cleanUp)

const docs = (url: string): McpServer => ({ name: 'docs', transport: { type: 'http', url } })

describe('Fremde MCP-Werkzeuge in der Schleife (G35)', () => {
  it('fragt mit dem Fingerabdruck des Servereintrags; ein geänderter Eintrag gibt einen anderen', async () => {
    const fake = await server({
      script: () => ({ lines: chatLines({ calls: [{ id: 'call_docs', name: 'docs__search', arguments: {} }] }) })
    })
    const { data, cwd } = await folders()
    const entries = { list: [docs('http://127.0.0.1/alt')] }
    const clients = fakeMcpClients(() => [{ name: 'search', description: '', inputSchema: { type: 'object' } }])
    const foreign = foreignServers(clients.clients, () => entries.list)
    const made = provider(fake.port, data, 8192, async (run) => createToolRegistry(await foreign.tools(run)))
    const record = recorder()
    const sessionId = newSession()
    await made.native.open({ sessionId, accountId: local, cwd }, record.emit)
    const asked = () =>
      vi.waitFor(() => {
        const found = record.events.filter(
          (event): event is Extract<NativeEvent, { kind: 'requested' }> => event.kind === 'requested'
        )
        expect(found.length).toBeGreaterThan(0)
        return found.at(-1)!.request
      })
    const first = startInput(sessionId, cwd, 'Suche')
    await made.native.start(first)
    const before = await asked()
    expect(before).toMatchObject({
      kind: 'tool',
      tool: 'docs__search',
      serverEntry: expect.stringMatching(/^[0-9a-f]{12}$/)
    })
    await made.native.interrupt({ sessionId, runId: first.runId })
    await record.ended(first.runId)
    entries.list = [docs('http://127.0.0.1/neu')]
    const count = record.events.length
    const second = startInput(sessionId, cwd, 'Noch einmal')
    await made.native.start(second)
    await vi.waitFor(() => expect(record.events.slice(count).some((event) => event.kind === 'requested')).toBe(true))
    const after = await asked()
    expect(after).toMatchObject({ kind: 'tool', tool: 'docs__search' })
    expect(after.serverEntry).not.toBe(before.serverEntry)
    await foreign.dispose()
  })
})
