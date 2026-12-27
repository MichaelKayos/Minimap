import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { STEP_LIMIT, windowFull } from '@src/main/adapters/ollama/run'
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
    // Die Aufzeichnung meldet 146 und 182 Prompt-Tokens; der Ersatz hebt jede Runde auf ein Token je 4 gesendete
    // Zeichen an, und der Systemprompt nennt den Arbeitsordner: Unter macOS und Windows ist der Pfad von `tmpdir()`
    // länger als unter Linux. Die Summe zählt beide Runden, die Belegung nur die letzte (mit ihren 13 Ausgabe-Tokens).
    const last = record.events.at(-3)
    const total = record.events.at(-2)
    expect(last).toMatchObject({ kind: 'context-usage', usage: { limit: 8192 } })
    expect(total).toMatchObject({ kind: 'usage', outputTokens: 21 + 13 })
    const secondPrompt = last?.kind === 'context-usage' && last.usage ? last.usage.used - 13 : 0
    const firstPrompt = total?.kind === 'usage' ? total.inputTokens - secondPrompt : 0
    expect(secondPrompt).toBeGreaterThanOrEqual(182)
    expect(firstPrompt).toBeGreaterThanOrEqual(146)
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
    // Der volle Kontext liegt in der eigenen Datei (G10), der Systemprompt nicht unter den Nachrichten (G36).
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

  it('lässt ein Modell, das immer denkt, auch ohne Schalter denken: Sonst stünden die Gedanken im Text', async () => {
    const { fake, cwd, made, record, sessionId } = await opened()
    const input = startInput(sessionId, cwd, '2+2?', { model: 'qwen3:4b' })
    expect(await made.native.start(input)).toEqual({ value: true })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(chatBodies(fake.requests)[0]).toMatchObject({ model: 'qwen3:4b', think: true })
  })

  it('schreibt beim Start in die Laufkonfiguration, ob das Modell Werkzeuge und Denken kann (G37)', async () => {
    const { cwd, made, record, sessionId } = await opened()
    const chat = startInput(sessionId, cwd, 'Hallo', { model: 'gemma3:1b' })
    await made.native.start(chat)
    await record.ended(chat.runId)
    expect(record.events.find((event) => event.kind === 'started')).toMatchObject({
      config: { model: 'gemma3:1b', abilities: { tools: false, thinking: false } }
    })
    const other = await opened()
    const tools = startInput(other.sessionId, other.cwd, 'Hallo')
    await other.made.native.start(tools)
    await other.record.ended(tools.runId)
    expect(other.record.events.find((event) => event.kind === 'started')).toMatchObject({
      config: { model: 'qwen3:1.7b', abilities: { tools: true, thinking: true } }
    })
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
    // Die Überlegung kommt wie bei Claude und Codex als `reasoning`, mit leerem Text an Beginn und Ende.
    const thinking = record.events.filter((event) => event.kind === 'reasoning')
    expect(thinking.length).toBeGreaterThan(10)
    expect(thinking[0]).toMatchObject({ text: '', observedAt: expect.any(Number) })
    expect(thinking.at(-1)).toMatchObject({ text: '' })
    expect(thinking.slice(1, -1).every((event) => event.kind === 'reasoning' && event.text !== '')).toBe(true)
    const kinds = record.kinds()
    expect(kinds.lastIndexOf('reasoning')).toBeLessThan(kinds.indexOf('text-delta'))
    expect(kinds).not.toContain('thinking-delta')
  })

  it.each([
    ['ein Skill', { kind: 'skill', id: 'pruefen' }, 'unsupported'],
    ['ein angehängtes Bild', { kind: 'attachment', name: 'bild.PNG' }, 'unsupported'],
    ['der Blick des Fensters', { kind: 'glance' }, 'unsupported'],
    ['eine Datei ohne Inhalt', { kind: 'file', entry: 'README.md' }, 'invalid-input']
  ] as const)('lehnt %s vor dem Senden ab (cli-aufrufe/21)', async (_, reference, reason) => {
    const { fake, cwd, made, record, sessionId } = await opened()
    const input = parse(nativeStart, { ...startInput(sessionId, cwd, 'Sieh dir das an'), references: [reference] })
    expect(await made.native.start(input)).toEqual({ reason })
    expect(chatBodies(fake.requests)).toEqual([])
    expect(record.events).toEqual([])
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

  // Gemessen mit Ollama 0.40.24 und llama3.2:1b: Die Vorlage setzt die Werkzeuge nur an die letzte Nachricht des
  // Nutzers; nach einem Aufruf zählte Runde 2 nur 102 statt 328 Prompt-Tokens. Das ist keine Kürzung.
  it('läuft weiter, wenn der Prompt nach einem Werkzeugaufruf schrumpft (G33)', async () => {
    const call = { id: 'call_1', name: 'list_dir', arguments: { path: '.' } }
    const { cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        count === 0
          ? { lines: chatLines({ calls: [call], promptTokens: 328, outputTokens: 20 }) }
          : { lines: chatLines({ text: ['Fertig'], promptTokens: 102, outputTokens: 10 }) }
    })
    const input = startInput(sessionId, cwd, 'Liste den Ordner auf', { model: 'llama3.2:1b' })
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
  })

  // Systemprompt und Werkzeuge entstehen je Lauf neu: Nur lesen bietet weniger Werkzeuge an, der Prompt schrumpft.
  it('läuft weiter, wenn der nächste Lauf weniger Werkzeuge anbietet und der Prompt schrumpft (G33)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({
      script: (_, count) => ({
        lines: chatLines({ text: ['Antwort'], promptTokens: count === 0 ? 500 : 120, outputTokens: 40 })
      })
    })
    const first = startInput(sessionId, cwd, 'Erste')
    await made.native.start(first)
    expect(await record.ended(first.runId)).toMatchObject({ kind: 'completed' })
    const second = startInput(sessionId, cwd, 'Zweite', { profile: 'read-only' })
    await made.native.start(second)
    expect(await record.ended(second.runId)).toMatchObject({ kind: 'completed' })
    const [before, after] = chatBodies(fake.requests)
    expect((after!['tools'] as unknown[]).length).toBeLessThan((before!['tools'] as unknown[]).length)
  })

  it('läuft weiter, solange der Prompt unter der Füllung des Fensters bleibt (G33)', async () => {
    const call = { id: 'call_1', name: 'read_file', arguments: { path: 'README.md' } }
    const { cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        count === 0
          ? { lines: chatLines({ calls: [call], promptTokens: 300, outputTokens: 50 }) }
          : { lines: chatLines({ text: ['Fertig'], promptTokens: 350, outputTokens: 10 }) }
    })
    const input = startInput(sessionId, cwd, 'Lies')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
  })

  // Gemessen mit Ollama 0.40.24 bei `num_ctx` 2048: Ein Gespräch, das nicht mehr passt, verliert still seine ältesten
  // Nachrichten und zählt danach 1790 (gemma3:1b) bzw. 1800 Tokens (llama3.2:1b); eines, das passt, 1204.
  it('erkennt den vollen Kontext an der Füllung des Fensters (G33)', () => {
    expect(windowFull(1790, 2048)).toBe(true)
    expect(windowFull(1800, 2048)).toBe(true)
    expect(windowFull(1204, 2048)).toBe(false)
    // Die Grenze selbst: 85 % von 2048 sind 1740,8.
    expect(windowFull(1741, 2048)).toBe(true)
    expect(windowFull(1740, 2048)).toBe(false)
    expect(windowFull(0, 2048)).toBe(false)
  })

  it('zählt das Denken nicht zur Füllung, die nächste Runde läuft weiter (G33)', async () => {
    const call = { id: 'call_1', name: 'read_file', arguments: { path: 'README.md' } }
    // Die gemessenen Zahlen um den Systemprompt der Schleife erhöht (rund 100 Tokens), den die Messung nicht hatte.
    const { cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        count === 0
          ? {
              lines: chatLines({
                thinking: ['x'.repeat(1117)],
                text: ['Ich lese nach.'],
                calls: [call],
                promptTokens: 131,
                outputTokens: 426
              })
            }
          : { lines: chatLines({ text: ['Fertig'], promptTokens: 162, outputTokens: 10 }) }
    })
    const input = startInput(sessionId, cwd, 'Lies', { effort: 'high' })
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
  })

  it('endet mit „Kontext voll“, wenn Ollama ein zu langes Gespräch still kürzt (G33)', async () => {
    const { cwd, made, record, sessionId } = await opened(
      {
        script: (_, count) => ({
          lines: chatLines({ text: ['Gut'], promptTokens: count === 0 ? 1204 : 1790, outputTokens: 10 })
        })
      },
      2048
    )
    const first = startInput(sessionId, cwd, 'Erste', { model: 'gemma3:1b' })
    await made.native.start(first)
    expect(await record.ended(first.runId)).toMatchObject({ kind: 'completed' })
    const second = startInput(sessionId, cwd, 'Zweite', { model: 'gemma3:1b' })
    await made.native.start(second)
    expect(await record.ended(second.runId)).toMatchObject({ kind: 'failed', reason: 'context-full' })
  })

  // Gemessen mit Ollama 0.40.24 und llama3.2:1b: 75 Zeilen mit je 79 `-` (6019 Zeichen) zählen 181 Tokens.
  it('läuft mit stark verdichtendem Inhalt weiter (G33)', async () => {
    const { cwd, made, record, sessionId } = await opened({
      script: () => ({ lines: chatLines({ text: ['Gelesen'], promptTokens: 181, outputTokens: 5 }) })
    })
    const lines = Array.from({ length: 75 }, () => '-'.repeat(79)).join('\n')
    const input = startInput(sessionId, cwd, lines, { model: 'llama3.2:1b' })
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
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
