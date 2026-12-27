import { access, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import type { ToolRegistry } from '@src/main/ports/local-tools'
import { fakeToolRegistry } from '@tests/fakes/local-tools'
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

const edit = { id: 'call_edit', name: 'edit_file', arguments: { path: 'README.md', old: 'alt', new: 'neu' } }
const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false
  )

async function opened(options: Parameters<typeof server>[0] = {}) {
  const fake = await server(options)
  const { data, cwd } = await folders()
  const made = provider(fake.port, data)
  const record = recorder()
  const sessionId = newSession()
  const snapshot = await made.native.open({ sessionId, accountId: local, cwd }, record.emit)
  if (!('value' in snapshot)) throw new Error('nicht geöffnet')
  return { fake, data, cwd, made, record, sessionId, snapshot: snapshot.value }
}

function requested(events: NativeEvent[]) {
  return vi.waitFor(() => {
    const event = events.find((item) => item.kind === 'requested')
    expect(event).toBeDefined()
    return event as Extract<NativeEvent, { kind: 'requested' }>
  })
}

describe('Gespräche mit Ollama', () => {
  it('fragt vor dem Schreiben mit Vorschlag und schreibt erst nach der Freigabe', async () => {
    const { cwd, made, record, sessionId } = await opened({
      script: (_, count) => ({ lines: count ? chatLines({ text: ['Erledigt.'] }) : chatLines({ calls: [edit] }) })
    })
    const input = startInput(sessionId, cwd, 'Ändere alt zu neu')
    await made.native.start(input)
    const { request } = await requested(record.events)
    expect(request).toMatchObject({
      kind: 'file',
      actionId: 'call_edit',
      subject: 'README.md',
      change: { operation: 'edit', preview: '- alt\n+ neu' }
    })
    // Vor der Anfrage das laufende Werkzeug: daran hängen Prüfstand und Erlaubnis der Session.
    const running = record.events[record.events.length - 2]
    expect(running).toMatchObject({ kind: 'tool', tool: { action: 'file', status: 'running', target: 'README.md' } })
    expect(made.tools.applied).toEqual([])
    const answer = { sessionId, runId: input.runId, requestId: request.requestId, actionId: request.actionId }
    expect(await made.native.answer({ ...answer, subject: 'anderes', decision: 'approve' })).toEqual({
      reason: 'wrong-request'
    })
    expect(await made.native.answer({ ...answer, subject: request.subject, decision: 'approve' })).toEqual({
      value: true
    })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(made.tools.applied).toEqual(['README.md'])
    expect(record.events.find((event) => event.kind === 'resolved')).toMatchObject({ decision: 'approve' })
    const done = record.events.filter((event) => event.kind === 'tool').at(-1)
    expect(done).toMatchObject({ tool: { status: 'completed', diff: { coverage: 'complete' } } })
  })

  it('gibt eine Ablehnung als Ergebnis ans Modell, ohne zu schreiben', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({
      script: (_, count) => ({ lines: count ? chatLines({ text: ['Gut.'] }) : chatLines({ calls: [edit] }) })
    })
    const input = startInput(sessionId, cwd, 'Ändere')
    await made.native.start(input)
    const { request } = await requested(record.events)
    await made.native.answer({ sessionId, runId: input.runId, ...request, decision: 'deny' })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(made.tools.applied).toEqual([])
    expect(chatBodies(fake.requests)[1]!.messages.at(-1)).toMatchObject({
      role: 'tool',
      content: expect.stringContaining('declined')
    })
  })

  it('unterbricht den Stream, behält den bisherigen Text und meldet „unterbrochen“ (G16)', async () => {
    const { data, cwd, made, record, sessionId, snapshot } = await opened({
      script: () => ({ lines: chatLines({ text: ['Ein ', 'Anfang'], done: false }), hold: true })
    })
    const input = startInput(sessionId, cwd, 'Erzähl')
    await made.native.start(input)
    await vi.waitFor(() => expect(record.kinds().filter((kind) => kind === 'text-delta')).toHaveLength(2))
    expect(await made.native.interrupt({ sessionId, runId: input.runId })).toEqual({ value: true })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'interrupted' })
    const file = JSON.parse(await readFile(join(data, `${snapshot.threadId}.json`), 'utf8'))
    expect(file.messages.at(-1)).toEqual({ role: 'assistant', content: 'Ein Anfang' })
  })

  it('wertet eine offene Freigabe beim Unterbrechen als abgelehnt', async () => {
    const { data, cwd, made, record, sessionId, snapshot } = await opened({
      script: () => ({ lines: chatLines({ calls: [edit] }) })
    })
    const input = startInput(sessionId, cwd, 'Ändere')
    await made.native.start(input)
    await requested(record.events)
    await made.native.interrupt({ sessionId, runId: input.runId })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'interrupted' })
    expect(record.events.find((event) => event.kind === 'resolved')).toMatchObject({ decision: 'deny' })
    expect(made.tools.applied).toEqual([])
    // Das Modell erfährt die Unterbrechung, nicht eine Ablehnung des Nutzers.
    const file = JSON.parse(await readFile(join(data, `${snapshot.threadId}.json`), 'utf8'))
    expect(file.messages.at(-1)).toMatchObject({ role: 'tool', content: expect.stringContaining('interrupted') })
    expect(file.messages.at(-1).content).not.toContain('declined')
  })

  it('beantwortet Werkzeugaufrufe einer abgebrochenen Antwort, damit die nächste Nachricht vollständig ist', async () => {
    const read = { id: 'call_read', name: 'read_file', arguments: { path: 'README.md' } }
    const { fake, cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        count === 0
          ? { lines: chatLines({ text: ['Ich lese'], calls: [read], done: false }), crash: true }
          : { lines: chatLines({ text: ['Gut.'] }) }
    })
    const first = startInput(sessionId, cwd, 'Lies')
    await made.native.start(first)
    expect(await record.ended(first.runId)).toMatchObject({ kind: 'failed', reason: 'server-crashed' })
    expect(made.tools.calls).toEqual([])
    const second = startInput(sessionId, cwd, 'Noch einmal')
    await made.native.start(second)
    expect(await record.ended(second.runId)).toMatchObject({ kind: 'completed' })
    const messages = chatBodies(fake.requests)[1]!.messages
    expect(messages.slice(-3)).toMatchObject([
      { role: 'assistant', content: 'Ich lese', tool_calls: [{ function: { name: 'read_file' } }] },
      { role: 'tool', tool_call_id: 'call_read', content: expect.stringContaining('Not run') },
      { role: 'user', content: 'Noch einmal' }
    ])
  })

  it('beantwortet Werkzeugaufrufe einer Antwort, die den Kontext füllt, damit die nächste Nachricht vollständig ist', async () => {
    const read = { id: 'call_read', name: 'read_file', arguments: { path: 'README.md' } }
    const { fake, cwd, made, record, sessionId } = await opened({
      script: (_, count) =>
        count === 0
          ? { lines: chatLines({ text: ['Ich lese'], calls: [read], doneReason: 'length' }) }
          : { lines: chatLines({ text: ['Gut.'] }) }
    })
    const first = startInput(sessionId, cwd, 'Lies')
    await made.native.start(first)
    expect(await record.ended(first.runId)).toMatchObject({ kind: 'failed', reason: 'context-full' })
    expect(made.tools.calls).toEqual([])
    const second = startInput(sessionId, cwd, 'Noch einmal')
    await made.native.start(second)
    expect(await record.ended(second.runId)).toMatchObject({ kind: 'completed' })
    const messages = chatBodies(fake.requests)[1]!.messages
    expect(messages.slice(-3)).toMatchObject([
      { role: 'assistant', content: 'Ich lese', tool_calls: [{ function: { name: 'read_file' } }] },
      { role: 'tool', tool_call_id: 'call_read', content: expect.stringContaining('context is full') },
      { role: 'user', content: 'Noch einmal' }
    ])
  })

  it('meldet den Absturz des Servers ohne Wiederholung (G18)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({ crash: true })
    const input = startInput(sessionId, cwd, 'Erzähl', { model: 'gemma3:1b' })
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'failed', reason: 'server-crashed', reusable: true })
    expect(chatBodies(fake.requests)).toHaveLength(1)
  })

  it('meldet einen Server, der zwischen zwei Runden verschwindet, als abgestürzt, nicht als offline (G18)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({
      script: () => ({ lines: chatLines({ calls: [edit] }) })
    })
    const input = startInput(sessionId, cwd, 'Ändere')
    await made.native.start(input)
    const { request } = await requested(record.events)
    await fake.close()
    const { requestId, actionId, subject } = request
    await made.native.answer({ sessionId, runId: input.runId, requestId, actionId, subject, decision: 'deny' })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'failed', reason: 'server-crashed' })
  })

  it('setzt nach einem Neustart aus der eigenen Kontextdatei fort; das Modell bleibt fest (G22)', async () => {
    const { fake, data, cwd, made, record, sessionId, snapshot } = await opened()
    const first = startInput(sessionId, cwd, 'Erste Frage', { model: 'gemma3:1b' })
    await made.native.start(first)
    const end = await record.ended(first.runId)
    await made.dispose()
    const again = provider(fake.port, data)
    const later = recorder()
    const lastRun = { runId: first.runId, config: first.config, result: { kind: 'completed' as const } }
    const resumed = await again.native.resume(
      { sessionId, accountId: local, cwd, threadId: snapshot.threadId, sequence: end.sequence, lastRun },
      later.emit
    )
    expect(resumed).toMatchObject({ value: { phase: 'free', threadId: snapshot.threadId, sequence: end.sequence } })
    expect(await again.native.start(startInput(sessionId, cwd, 'Anderes Modell'))).toEqual({ reason: 'unsupported' })
    const second = startInput(sessionId, cwd, 'Zweite Frage', { model: 'gemma3:1b' })
    await again.native.start(second)
    expect(await later.ended(second.runId)).toMatchObject({ kind: 'completed', sequence: end.sequence + 5 })
    const last = chatBodies(fake.requests).at(-1)!
    expect(last.messages.map((item) => item.role)).toEqual(['system', 'user', 'assistant', 'user'])
    expect(last.messages[1]).toMatchObject({ content: 'Erste Frage' })
  })

  it('hält den letzten Systemprompt in der Kontextdatei und zeigt ihn nach einem Neustart (G36)', async () => {
    const { fake, data, cwd, made, record, sessionId, snapshot } = await opened()
    const first = startInput(sessionId, cwd, 'Erste Frage', { model: 'gemma3:1b' })
    await made.native.start(first)
    const end = await record.ended(first.runId)
    const system = made.prompt(sessionId)
    expect(system).toContain('Regel aus AGENTS')
    const file = JSON.parse(await readFile(join(data, `${snapshot.threadId}.json`), 'utf8'))
    expect(file.system).toBe(system)
    await made.dispose()
    const again = provider(fake.port, data)
    expect(again.prompt(sessionId)).toBeUndefined()
    await again.native.resume(
      { sessionId, accountId: local, cwd, threadId: snapshot.threadId, sequence: end.sequence, lastRun: null },
      () => undefined
    )
    expect(again.prompt(sessionId)).toBe(system)
  })

  it('liest eine ältere Kontextdatei ohne Systemprompt; dann gibt es bis zum nächsten Lauf keinen (G36)', async () => {
    const { fake, data, cwd, made, sessionId, snapshot } = await opened()
    await made.dispose()
    const file = join(data, `${snapshot.threadId}.json`)
    await writeFile(file, JSON.stringify({ version: 1, model: null, messages: [] }))
    const again = provider(fake.port, data)
    const resumed = await again.native.resume(
      { sessionId, accountId: local, cwd, threadId: snapshot.threadId, sequence: 0, lastRun: null },
      () => undefined
    )
    expect(resumed).toMatchObject({ value: { phase: 'free' } })
    expect(again.prompt(sessionId)).toBeUndefined()
  })

  it('löscht die Kontextdatei mit der Session (G10) und kennt den Thread danach nicht mehr', async () => {
    const { data, cwd, made, sessionId, snapshot } = await opened()
    const file = join(data, `${snapshot.threadId}.json`)
    expect(await exists(file)).toBe(true)
    await made.native.forget?.(sessionId, snapshot.threadId)
    expect(await exists(file)).toBe(false)
    const resumed = await made.native.resume(
      { sessionId, accountId: local, cwd, threadId: snapshot.threadId, sequence: 1, lastRun: null },
      () => undefined
    )
    expect(resumed).toEqual({ reason: 'session-not-found' })
  })

  it('öffnet je Session und je Thread nur ein Gespräch, und je Gespräch nur einen Lauf', async () => {
    const { cwd, made, record, sessionId, snapshot } = await opened({
      script: () => ({ lines: chatLines({ text: ['…'], done: false }), hold: true })
    })
    expect(await made.native.open({ sessionId, accountId: local, cwd }, () => undefined)).toEqual({ reason: 'busy' })
    const other = newSession()
    const thread = { accountId: local, cwd, threadId: snapshot.threadId, sequence: 0, lastRun: null }
    expect(await made.native.resume({ sessionId: other, ...thread }, () => undefined)).toEqual({ reason: 'busy' })
    const input = startInput(sessionId, cwd, 'Eins')
    expect(await made.native.start(input)).toEqual({ value: true })
    expect(await made.native.start(startInput(sessionId, cwd, 'Zwei'))).toEqual({ reason: 'busy' })
    expect(await made.native.interrupt({ sessionId, runId: startInput(sessionId, cwd, 'x').runId })).toEqual({
      reason: 'wrong-run'
    })
    await made.native.interrupt({ sessionId, runId: input.runId })
    await record.ended(input.runId)
    expect(await made.native.close(sessionId)).toEqual({ value: true })
    expect(record.kinds().at(-1)).toBe('closed')
    expect(await made.native.start(startInput(sessionId, cwd, 'Drei'))).toEqual({ reason: 'wrong-session' })
  })

  it('lehnt Start in fremdem Ordner, Shell und unbekanntes Modell ab, ohne zu senden', async () => {
    const { fake, cwd, made, sessionId } = await opened()
    const elsewhere = startInput(sessionId, cwd, 'x')
    elsewhere.config = { ...elsewhere.config, cwd: absolutePath(cwd + '-anders') }
    expect(await made.native.start(elsewhere)).toEqual({ reason: 'missing-folder' })
    expect(await made.native.start(startInput(sessionId, cwd, 'x', { shell: true }))).toEqual({ reason: 'unsupported' })
    expect(await made.native.start(startInput(sessionId, cwd, 'x', { profile: 'workspace' }))).toEqual({
      reason: 'unsupported'
    })
    expect(await made.native.start(startInput(sessionId, cwd, 'x', { model: 'nope:1b' }))).toEqual({
      reason: 'missing'
    })
    expect(chatBodies(fake.requests)).toHaveLength(0)
  })
})

describe('Lauf und Ende der Session für die Werkzeugquellen (ollama-integration/11)', () => {
  it('nennt dem Register, ob die Session nur lesen darf (G28)', async () => {
    const { cwd, made, record, sessionId } = await opened()
    const reading = startInput(sessionId, cwd, 'Lies', { profile: 'read-only' })
    await made.native.start(reading)
    await record.ended(reading.runId)
    const writing = startInput(sessionId, cwd, 'Schreib')
    await made.native.start(writing)
    await record.ended(writing.runId)
    expect(made.runs.map((run) => [run.sessionId, run.folder, run.readOnly])).toEqual([
      [sessionId, cwd, true],
      [sessionId, cwd, false]
    ])
  })

  it('endet still, wenn die Session schließt, während das Register noch startet', async () => {
    const fake = await server()
    const { data, cwd } = await folders()
    let release: (registry: ToolRegistry) => void = () => {}
    const registry = vi.fn(() => new Promise<ToolRegistry>((resolve) => (release = resolve)))
    const made = provider(fake.port, data, 8192, registry)
    const record = recorder()
    const sessionId = newSession()
    await made.native.open({ sessionId, accountId: local, cwd }, record.emit)
    const started = made.native.start(startInput(sessionId, cwd, 'Hallo'))
    await vi.waitFor(() => expect(registry).toHaveBeenCalledOnce())
    await made.native.close(sessionId)
    release(fakeToolRegistry().registry)
    expect(await started).toEqual({ reason: 'connection-lost' })
    expect(record.kinds()).toEqual(['closed'])
    expect(chatBodies(fake.requests)).toHaveLength(0)
  })

  it('meldet das Ende der Session beim Schließen, beim Löschen und beim Ende der App je einmal', async () => {
    const { made, sessionId, snapshot } = await opened()
    expect(made.ended).not.toHaveBeenCalled()
    await made.native.close(sessionId)
    expect(made.ended).toHaveBeenCalledExactlyOnceWith(sessionId)
    await made.native.forget?.(sessionId, snapshot.threadId)
    expect(made.ended).toHaveBeenCalledOnce()
    const other = await opened()
    await other.made.dispose()
    expect(other.made.ended).toHaveBeenCalledExactlyOnceWith(other.sessionId)
  })
})
