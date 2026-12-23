/**
 * Der Server `minimap` als stdio-Prozess (agenten-zugriff/11): `claude` und Codex starten ihn für eigene Sessions mit
 * `--minimap-mcp-server=minimap`. Jeder Werkzeugaufruf geht als Zeile an die lokale Tür, mit dem Token je Session aus
 * der Umgebung des Prozesses und seinem Arbeitsordner; die Antwort der Tür wird zur Antwort des Werkzeugs.
 */
import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { runAgentApiStdio } from '@src/main/adapters/agent-api-stdio/serve'
import type { AgentDoorClient } from '@src/main/ports/agent-api-door'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { EXAMPLE_OPERATIONS } from '@tests/support/agent-api-example'

const TOKEN = 'mma_' + 'A'.repeat(43)

function serve(door: AgentDoorClient, env: Record<string, string> = { [AGENT_TOKEN_VARIABLE]: TOKEN }) {
  const stdin = new PassThrough()
  const lines: unknown[] = []
  const done = runAgentApiStdio({
    env,
    cwd: '/u/work',
    stdin,
    write: (text) => {
      for (const line of text.split('\n').filter(Boolean)) lines.push(JSON.parse(line))
    },
    operations: EXAMPLE_OPERATIONS,
    door
  })
  const send = (message: object) => stdin.write(`${JSON.stringify(message)}\n`)
  return { stdin, lines, done, send }
}

const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }
}

async function until(lines: unknown[], count: number) {
  for (let tries = 0; lines.length < count && tries < 200; tries++) await new Promise((r) => setTimeout(r, 5))
}

describe('Server minimap über stdio an der Tür', () => {
  it('fragt die Tür mit Token und Ordner; Wert und Bild der Antwort gehen hinaus', async () => {
    const frames: unknown[] = []
    const door: AgentDoorClient = {
      ask: async (frame) => {
        frames.push(frame)
        return {
          reply: {
            apiVersion: AGENT_API_VERSION,
            ok: true,
            result: { said: 'a' },
            text: 'a',
            images: [{ mimeType: 'image/png', data: 'iVBO' }]
          }
        }
      }
    }
    const { lines, send, stdin, done } = serve(door)
    send(initialize)
    send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'demo_echo', arguments: { text: 'a' } } })
    await until(lines, 2)
    stdin.end()
    await done
    expect(frames).toEqual([
      {
        apiVersion: AGENT_API_VERSION,
        operation: 'demo.echo',
        input: { text: 'a' },
        tokens: { agent: TOKEN },
        folder: '/u/work'
      }
    ])
    expect(lines[1]).toMatchObject({
      id: 2,
      result: {
        isError: false,
        structuredContent: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'a' } },
        content: [
          { type: 'text', text: 'a' },
          { type: 'image', mimeType: 'image/png', data: 'iVBO' }
        ]
      }
    })
  })

  it('ohne laufende App antwortet das Werkzeug app-not-running; ein Grund der Tür bleibt der Grund', async () => {
    let answer: Awaited<ReturnType<AgentDoorClient['ask']>> = { reason: 'app-not-running' }
    const { lines, send, stdin, done } = serve({ ask: async () => answer })
    send(initialize)
    send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'demo_echo', arguments: { text: 'a' } } })
    await until(lines, 2)
    answer = { reply: { apiVersion: AGENT_API_VERSION, ok: false, reason: 'access-revoked' } }
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'demo_echo', arguments: { text: 'a' } } })
    await until(lines, 3)
    stdin.end()
    await done
    expect(lines[1]).toMatchObject({ result: { isError: true, structuredContent: { reason: 'app-not-running' } } })
    expect(lines[2]).toMatchObject({ result: { isError: true, structuredContent: { reason: 'access-revoked' } } })
  })
})
