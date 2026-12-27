// Minimaps eigene MCP-Werkzeuge in der Schleife von Ollama (ollama-integration/10, G12, G28): gegen den Fake-Server,
// mit dem echten Register und einem Aufruf je Quelle. Mail läuft über `bindMail`, wie bei Codex.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createToolRegistry, minimapTools } from '@src/main/local-agent'
import type { MailToolHandler } from '@src/main/ports/native-agent-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { fakeLocalToolSources } from '@tests/fakes/local-tool-sources'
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
} from '../adapters/ollama/ollama-harness'

afterEach(cleanUp)

const report = { task: 'ho-01m9j8wh4r6m9wcn36', feedback: 'an-01m9j631vryj1tbam6', change: 'Knopf größer' }

/** Eine Session, deren Modell zuerst `call` aufruft und dann mit Text endet. */
async function opened(call: { name: string; arguments: Record<string, unknown> }) {
  const fake = await server({
    script: (_, count) => ({
      lines: count ? chatLines({ text: ['Fertig.'] }) : chatLines({ calls: [{ id: 'call_eins', ...call }] })
    })
  })
  const { data, cwd } = await folders()
  const sources = fakeLocalToolSources()
  const made = provider(fake.port, data, 8192, async (run) =>
    createToolRegistry(await minimapTools(sources.sources, run))
  )
  const record = recorder()
  const sessionId = newSession()
  const snapshot = await made.native.open({ sessionId, accountId: local, cwd }, record.emit)
  if (!('value' in snapshot)) throw new Error('nicht geöffnet')
  return { fake, cwd, made, record, sessionId, sources }
}

const toolMessage = (fake: Awaited<ReturnType<typeof opened>>['fake']) => chatBodies(fake.requests)[1]!.messages.at(-1)

const offered = (fake: Awaited<ReturnType<typeof opened>>['fake']) =>
  (chatBodies(fake.requests)[0]!['tools'] as { function: { name: string } }[]).map((tool) => tool.function.name)

function requested(events: NativeEvent[]) {
  return vi.waitFor(() => {
    const event = events.find((item) => item.kind === 'requested')
    expect(event).toBeDefined()
    return event as Extract<NativeEvent, { kind: 'requested' }>
  })
}

describe('Minimaps eigene Werkzeuge in der Schleife (G12)', () => {
  it('ruft ein Werkzeug der Erweiterung im Prozess, ohne Freigabe für Lesen', async () => {
    const { fake, cwd, made, record, sessionId, sources } = await opened({ name: 'validate_manifest', arguments: {} })
    const input = startInput(sessionId, cwd, 'Prüfe das Manifest')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(sources.calls).toEqual([{ source: 'extensions', name: 'validate_manifest', input: {} }])
    expect(toolMessage(fake)).toMatchObject({ role: 'tool', content: expect.stringContaining('"valid":true') })
    expect(record.events.filter((event) => event.kind === 'tool').at(-1)).toMatchObject({
      tool: { action: 'other', target: 'validate_manifest', status: 'completed' }
    })
  })

  it('fragt vor `report_result` mit einer Anfrage `tool` ohne Diff und meldet erst nach der Freigabe', async () => {
    const { cwd, made, record, sessionId, sources } = await opened({ name: 'report_result', arguments: report })
    const input = startInput(sessionId, cwd, 'Melde das Ergebnis')
    await made.native.start(input)
    const { request } = await requested(record.events)
    expect(request).toMatchObject({ kind: 'tool', tool: 'report_result', actionId: 'call_eins' })
    expect(request.subject).toContain('report_result')
    expect(request.subject).toContain('Knopf größer')
    expect(request.change).toBeUndefined()
    expect(sources.calls).toEqual([])
    await made.native.answer({ sessionId, runId: input.runId, ...request, decision: 'approve' })
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(sources.calls).toEqual([{ source: 'studio', name: 'report_result', input: report }])
  })

  it('ruft die Mail über den gebundenen Handler mit Session, Lauf und Kennung des Aufrufs (`bindMail`)', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({ name: 'minimap_sessions', arguments: {} })
    expect(made.native.supportsMail?.(sessionId)).toBe(false)
    const handler = vi.fn<MailToolHandler>(async () => ({ value: '{"targets":[]}' }))
    const bound = made.native.bindMail!(handler)
    expect(made.native.supportsMail?.(sessionId)).toBe(true)
    const input = startInput(sessionId, cwd, 'Wer ist da?')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(handler).toHaveBeenCalledWith({
      sessionId,
      runId: input.runId,
      callId: 'call_eins',
      action: { kind: 'list' }
    })
    expect(toolMessage(fake)).toMatchObject({ role: 'tool', content: '{"targets":[]}' })
    bound.dispose()
    expect(made.native.supportsMail?.(sessionId)).toBe(false)
  })
})

describe('Schnittmenge aus Werkzeug und Session (G28)', () => {
  it('bietet im Profil „nur lesen“ nur Werkzeuge ohne Freigabe an; Senden zählt als Schreiben', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({ name: 'minimap_send', arguments: {} })
    made.native.bindMail!(async () => ({ value: '{}' }))
    const input = startInput(sessionId, cwd, 'Schau nur', { profile: 'read-only' })
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(offered(fake)).toEqual([
      'validate_manifest',
      'extension_status',
      'describe_api',
      'list_events',
      'events_since',
      'minimap_sessions',
      'minimap_status'
    ])
    expect(toolMessage(fake)).toMatchObject({ content: expect.stringContaining('no tool with this name') })
  })

  it('bietet ohne gebundenen Handler keine Mail-Werkzeuge an', async () => {
    const { fake, cwd, made, record, sessionId } = await opened({ name: 'minimap_sessions', arguments: {} })
    const input = startInput(sessionId, cwd, 'Wer ist da?')
    await made.native.start(input)
    expect(await record.ended(input.runId)).toMatchObject({ kind: 'completed' })
    expect(offered(fake).filter((name) => name.startsWith('minimap_'))).toEqual([])
  })
})
