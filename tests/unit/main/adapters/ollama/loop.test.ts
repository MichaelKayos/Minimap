import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { STEP_LIMIT } from '@src/main/adapters/ollama/run'
import { chatLines } from '@tests/fakes/ollama-server'
import {
  chatBodies,
  cleanUp,
  folders,
  local,
  newSession,
  provider,
  recorder,
  server,
  startInput
} from './ollama-harness'

afterEach(cleanUp)

async function opened(options: Parameters<typeof server>[0] = {}, contextLength?: number) {
  const fake = await server(options)
  const { data, cwd } = await folders()
  const made = provider(fake.port, data, contextLength)
  const record = recorder()
  const sessionId = newSession()
  const snapshot = await made.native.open({ sessionId, accountId: local, cwd }, record.emit)
  if (!('value' in snapshot)) throw new Error('nicht geöffnet')
  return { fake, data, cwd, made, record, sessionId, snapshot: snapshot.value }
}

describe('Die Schleife von Ollama', () => {
  it('ruft ein Werkzeug, gibt das Ergebnis als Nachricht `tool` zurück und endet mit der Antwort', async () => {
    const { fake, data, cwd, made, record, sessionId, snapshot } = await opened()
    const input = startInput(sessionId, cwd, 'Wie heißt das Projekt?')
    expect(await made.native.start(input)).toEqual({ value: true })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(record.kinds()).toEqual([
      'started',
      'context-usage',
      'tool',
      'tool',
      'text-delta',
      'context-usage',
      'usage',
      'completed'
    ])
    expect(record.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(record.events[3]).toMatchObject({
      tool: { actionId: 'call_ceioyzdk', action: 'read', target: 'README.md', status: 'completed' }
    })
    expect(record.events.at(-2)).toMatchObject({ kind: 'usage', inputTokens: 146 + 182, outputTokens: 21 + 13 })
    expect(record.events.at(-3)).toMatchObject({ usage: { used: 195, limit: 8192 } })
    const [first, second] = chatBodies(fake.requests)
    expect(first).toMatchObject({ model: 'qwen3:1.7b', stream: true, think: false, options: { num_ctx: 8192 } })
    expect((first!['tools'] as unknown[]).length).toBe(5)
    // Systemprompt nach G17: mit AGENTS.md, nie CLAUDE.md.
    expect(first!.messages[0]).toMatchObject({ role: 'system' })
    expect(first!.messages[0]!.content).toContain('Regel aus AGENTS')
    expect(first!.messages[0]!.content).not.toContain('CLAUDE')
    expect(made.prompt(sessionId)).toBe(first!.messages[0]!.content)
    expect(second!.messages.at(-1)).toEqual({
      role: 'tool',
      content: '1: # README.md',
      tool_call_id: 'call_ceioyzdk',
      tool_name: 'read_file'
    })
    // Der volle Kontext liegt in der eigenen Datei (G10), ohne Systemprompt.
    const file = JSON.parse(await readFile(join(data, `${snapshot.threadId}.json`), 'utf8'))
    expect(file.model).toBe('qwen3:1.7b')
    expect(file.messages.map((item: { role: string }) => item.role)).toEqual(['user', 'assistant', 'tool', 'assistant'])
  })

  it('lässt ein Modell ohne Werkzeuge ohne Werkzeuge und ohne Denken laufen (G6)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened()
    const input = startInput(sessionId, cwd, 'Hallo', { model: 'gemma3:1b' })
    expect(await made.native.start(input)).toEqual({ value: true })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    const [body] = chatBodies(fake.requests)
    expect(body).not.toHaveProperty('tools')
    expect(body).not.toHaveProperty('think')
    expect(body!.messages[0]!.content).toContain('no tools')
  })

  it('denkt nur mit eingeschaltetem Schalter und nur bei Modellen mit `thinking` (G20)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened()
    expect(
      await made.native.start(startInput(sessionId, cwd, '2+2?', { model: 'llama3.2:1b', effort: 'high' }))
    ).toEqual({ reason: 'unsupported' })
    const input = startInput(sessionId, cwd, '2+2?', { effort: 'high' })
    expect(await made.native.start(input)).toEqual({ value: true })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(chatBodies(fake.requests)[0]).toMatchObject({ think: true })
    const thinking = record.events.filter((event) => event.kind === 'thinking-delta')
    expect(thinking.length).toBeGreaterThan(10)
    expect(record.kinds().indexOf('thinking-delta')).toBeLessThan(record.kinds().indexOf('text-delta'))
  })

  it('bietet im Profil „nur lesen“ nur die lesenden Werkzeuge an', async () => {
    const { fake, cwd, made, record, sessionId } = await opened()
    const input = startInput(sessionId, cwd, 'Lies', { profile: 'read-only' })
    await made.native.start(input)
    await record.ended(input.runId)
    const tools = chatBodies(fake.requests)[0]!['tools'] as { function: { name: string } }[]
    expect(tools.map((tool) => tool.function.name)).toEqual(['read_file', 'list_dir', 'search'])
  })

  it('endet nach 25 Werkzeugaufrufen mit „Schrittgrenze erreicht“, und eine neue Nachricht setzt fort (G27)', async () => {
    let looping = true
    const call = (count: number) => ({ id: `call_${count}`, name: 'read_file', arguments: { path: 'README.md' } })
    const { fake, cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        looping ? { lines: chatLines({ calls: [call(count)] }) } : { lines: chatLines({ text: ['Fertig.'] }) }
    })
    const input = startInput(sessionId, cwd, 'Lies immer weiter')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'failed', reason: 'step-limit', reusable: true })
    expect(made.tools.calls).toHaveLength(STEP_LIMIT)
    expect(chatBodies(fake.requests)).toHaveLength(STEP_LIMIT + 1)
    looping = false
    const next = startInput(sessionId, cwd, 'Mach weiter')
    expect(await made.native.start(next)).toEqual({ value: true })
    expect(await record.ended(next.runId)).toMatchObject({ kind: 'completed' })
    const last = chatBodies(fake.requests).at(-1)!
    // Der übersprungene Aufruf hat eine Antwort, der Kontext bleibt vollständig.
    expect(last.messages.at(-2)).toMatchObject({ role: 'tool', content: expect.stringContaining('step limit') })
    expect(last.messages.at(-1)).toEqual({ role: 'user', content: 'Mach weiter' })
  })

  it('endet mit „Kontext voll“, wenn Prompt und Antwort `num_ctx` erreichen (G7)', async () => {
    const { cwd, made, record, sessionId } = await opened(
      { script: () => ({ lines: chatLines({ text: ['Zu viel'], promptTokens: 4000, outputTokens: 96 }) }) },
      4096
    )
    const input = startInput(sessionId, cwd, 'Lang')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'failed', reason: 'context-full' })
    expect(record.events.find((event) => event.kind === 'context-usage')).toMatchObject({
      usage: { used: 4096, limit: 4096 }
    })
  })

  it('wertet `done_reason: length` als „Kontext voll“', async () => {
    const { cwd, made, record, sessionId } = await opened({
      script: () => ({ lines: chatLines({ text: ['Abgeschn'], doneReason: 'length' }) })
    })
    const input = startInput(sessionId, cwd, 'Lang')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'failed', reason: 'context-full' })
  })
})
