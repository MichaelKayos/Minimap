import { afterEach, describe, expect, it } from 'vitest'
import { ollamaHttp } from '@src/main/adapters/ollama/http'
import type { OllamaChatPart, OllamaChatRequest } from '@src/main/ports/ollama-api'
import { chatLines, closedPort, startOllamaServer, type OllamaServerOptions } from '@tests/fakes/ollama-server'

const servers: { close(): Promise<void> }[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})
async function serve(options: OllamaServerOptions = {}) {
  const server = await startOllamaServer(options)
  servers.push(server)
  return { server, api: ollamaHttp(() => server.port) }
}

describe('Ollama über HTTP', () => {
  it('fragt nur Version, Liste und Details ab und lädt dabei kein Modell', async () => {
    const { server, api } = await serve()
    expect(await api.version()).toEqual({ value: '0.40.24' })
    const tags = await api.tags()
    expect(tags).toMatchObject({ value: [{ name: 'gemma3:1b' }, { name: 'llama3.2:1b' }, { name: 'qwen3:1.7b' }] })
    expect(await api.show('qwen3:1.7b')).toEqual({
      value: { capabilities: ['completion', 'tools', 'thinking'], contextLength: 40960 }
    })
    expect(server.requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /api/version',
      'GET /api/tags',
      'POST /api/show'
    ])
    expect(server.requests[2]?.body).toEqual({ model: 'qwen3:1.7b' })
  })

  it('meldet ein unbekanntes Modell nach dem HTTP-Status, nicht nach dem Text', async () => {
    const { api } = await serve()
    expect(await api.show('nope:1b')).toEqual({ reason: 'model-missing' })
  })

  it('hält einen fremden Dienst auf dem Port nicht für Ollama', async () => {
    const { api } = await serve({ foreign: true })
    expect(await api.version()).toEqual({ reason: 'invalid-reply' })
    expect(await api.tags()).toEqual({ reason: 'model-missing' })
  })

  it('unterscheidet abgelehnte und abgebrochene Verbindungen', async () => {
    const port = await closedPort()
    expect(await ollamaHttp(() => port).version()).toEqual({ reason: 'server-unreachable' })
    const { api } = await serve({ crashShow: true })
    expect(await api.show('qwen3:1.7b')).toEqual({ reason: 'server-gone' })
  })

  it('bricht auf Wunsch ab, auch vor dem Senden', async () => {
    const { api } = await serve()
    const before = new AbortController()
    before.abort()
    expect(await api.version(before.signal)).toEqual({ reason: 'canceled' })
    const during = new AbortController()
    const reply = api.tags(during.signal)
    during.abort()
    expect(await reply).toEqual({ reason: 'canceled' })
  })

  it('liest den Port bei jedem Aufruf neu', async () => {
    const first = await serve()
    const second = await serve()
    let port = first.server.port
    const api = ollamaHttp(() => port)
    await api.version()
    port = second.server.port
    await api.version()
    expect([first.server.requests.length, second.server.requests.length]).toEqual([1, 1])
  })
})

describe('Fake-Server für den Chat', () => {
  async function chat(options: OllamaServerOptions, body: object) {
    const { server } = await serve(options)
    return fetch(`http://127.0.0.1:${server.port}/api/chat`, { method: 'POST', body: JSON.stringify(body) })
  }

  it('spielt den Werkzeugaufruf als NDJSON ab und lehnt Werkzeuge und Denken ohne Fähigkeit ab', async () => {
    const tools = [{ type: 'function', function: { name: 'read_file' } }]
    const reply = await chat({}, { model: 'qwen3:1.7b', tools })
    const lines = (await reply.text()).trim().split('\n')
    expect(lines.map((line) => JSON.parse(line).done)).toEqual([false, true])
    expect((await chat({}, { model: 'gemma3:1b', tools })).status).toBe(400)
    expect((await chat({}, { model: 'gemma3:1b', think: true })).status).toBe(400)
    expect((await chat({}, { model: 'nope:1b' })).status).toBe(404)
  })

  it('bricht den Stream mitten drin ab', async () => {
    const reply = await chat({ crash: true }, { model: 'qwen3:1.7b' })
    await expect(reply.text()).rejects.toThrow()
  })
})

describe('Chat über HTTP', () => {
  const request: OllamaChatRequest = {
    model: 'qwen3:1.7b',
    messages: [{ role: 'user', content: 'Lies README.md' }],
    tools: [{ name: 'read_file', description: 'Read a file.', parameters: { type: 'object' } }],
    think: false,
    contextLength: 8192
  }
  async function chat(options: OllamaServerOptions, input = request, signal = new AbortController().signal) {
    const { server, api } = await serve(options)
    const parts: OllamaChatPart[] = []
    const reply = await api.chat(input, signal, (part) => parts.push(part))
    return { server, parts, reply }
  }

  it('sendet Werkzeuge, Denken und `num_ctx` und liest den ganzen Werkzeugaufruf aus einer Zeile', async () => {
    const { server, parts, reply } = await chat({})
    expect(parts).toEqual([
      { kind: 'tool-call', id: 'call_ceioyzdk', name: 'read_file', arguments: { path: 'README.md' } }
    ])
    expect(reply).toEqual({ value: { doneReason: 'stop', promptTokens: 146, outputTokens: 21 } })
    expect(server.requests[0]?.body).toEqual({
      model: 'qwen3:1.7b',
      stream: true,
      messages: [{ role: 'user', content: 'Lies README.md' }],
      tools: [
        {
          type: 'function',
          function: { name: 'read_file', description: 'Read a file.', parameters: { type: 'object' } }
        }
      ],
      think: false,
      options: { num_ctx: 8192 }
    })
  })

  it('trennt Denken und Text und gibt einem Aufruf ohne Kennung eine eigene', async () => {
    const lines = chatLines({ thinking: ['Hm'], text: ['Ja'], calls: [{ name: 'search', arguments: {} }] })
    const { parts } = await chat({ script: () => ({ lines }) })
    expect(parts).toEqual([
      { kind: 'thinking', text: 'Hm' },
      { kind: 'text', text: 'Ja' },
      { kind: 'tool-call', id: expect.stringMatching(/^call-/), name: 'search', arguments: {} }
    ])
  })

  it('gibt Aufrufen ohne Kennung Kennungen, die sich über Antworten hinweg nie wiederholen', async () => {
    const calls = [
      { name: 'search', arguments: {} },
      { name: 'search', arguments: {} }
    ]
    const first = await chat({ script: () => ({ lines: chatLines({ calls }) }) })
    const second = await chat({ script: () => ({ lines: chatLines({ calls }) }) })
    const ids = [...first.parts, ...second.parts].flatMap((part) => (part.kind === 'tool-call' ? [part.id] : []))
    expect(ids).toHaveLength(4)
    expect(new Set(ids).size).toBe(4)
  })

  it('entscheidet nach dem Status: 404 ist ein fehlendes Modell, 400 abgelehnt', async () => {
    expect((await chat({}, { ...request, model: 'nope:1b' })).reply).toEqual({ reason: 'model-missing' })
    expect((await chat({}, { ...request, model: 'gemma3:1b' })).reply).toEqual({ reason: 'rejected' })
  })

  it('meldet den Abbruch des Servers mitten im Stream als `server-gone`, den fehlenden Server als nicht erreichbar', async () => {
    const crashed = await chat({ crash: true }, { ...request, tools: [] })
    expect(crashed.reply).toEqual({ reason: 'server-gone' })
    expect(crashed.parts.length).toBeGreaterThan(0)
    const truncated = await chat({ script: () => ({ lines: chatLines({ text: ['halb'], done: false }) }) })
    expect(truncated.reply).toEqual({ reason: 'server-gone' })
    const port = await closedPort()
    const reply = await ollamaHttp(() => port).chat(request, new AbortController().signal, () => undefined)
    expect(reply).toEqual({ reason: 'server-unreachable' })
  })

  it('schließt die Verbindung beim Abbruch und liefert danach keine Stücke mehr', async () => {
    const controller = new AbortController()
    const { server, api } = await serve({
      script: () => ({ lines: chatLines({ text: ['a'], done: false }), hold: true })
    })
    const parts: OllamaChatPart[] = []
    const reply = api.chat(request, controller.signal, (part) => {
      parts.push(part)
      controller.abort()
    })
    expect(await reply).toEqual({ reason: 'canceled' })
    expect(parts).toEqual([{ kind: 'text', text: 'a' }])
    expect(server.requests).toHaveLength(1)
  })

  it('liest eine Zeile mit `error` als abgelehnt, ohne den Text zu deuten', async () => {
    const { reply } = await chat({ script: () => ({ lines: ['{"error":"model runner has unexpectedly stopped"}'] }) })
    expect(reply).toEqual({ reason: 'rejected' })
  })
})
