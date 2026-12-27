// Minimaps eigene MCP-Werkzeuge im Register (ollama-integration/10, G12, G28): Erweiterungen, Studio und Inbox-Mail
// direkt im Prozess, mit Quelle und Freigabe nach der Art des Werkzeugs, nur mit dem Recht der Session.
import { describe, expect, it } from 'vitest'
import { createToolRegistry, minimapTools, type ToolStep } from '@src/main/local-agent'
import { absolutePath } from '@src/shared/brands'
import { fakeLocalToolSources } from '@tests/fakes/local-tool-sources'
import { sid } from '@tests/fakes/session-id'

const folder = absolutePath('/arbeit')
const sessionId = sid('11111111-1111-4111-8111-111111111111')
const report = { task: 'ho-01m9j8wh4r6m9wcn36', feedback: 'an-01m9j631vryj1tbam6', change: 'Knopf größer' }

async function registry(fake = fakeLocalToolSources(), mail = true) {
  const tools = await minimapTools(fake.sources, { folder, sessionId, ...(mail && { mail: fake.mail }) })
  return { fake, registry: createToolRegistry(tools) }
}

const call = (built: Awaited<ReturnType<typeof registry>>, name: string, input: unknown = {}) =>
  built.registry.call(name, input, { folder, callId: 'call_1' })

async function applied(step: ToolStep) {
  if (step.kind !== 'approval') throw new Error('keine Freigabe')
  expect(step.preview).toBeUndefined()
  return step.apply()
}

describe('Minimaps eigene Werkzeuge im Register (G12)', () => {
  it('nennt jedes Werkzeug mit seiner Quelle; Lesen ohne, Schreiben und Senden mit Freigabe', async () => {
    const { registry: built } = await registry()
    expect(built.list().map(({ name, source, approval }) => [name, source, approval])).toEqual([
      ['scaffold_extension', 'extensions', 'required'],
      ['validate_manifest', 'extensions', 'none'],
      ['build_extension', 'extensions', 'required'],
      ['reload_extension', 'extensions', 'required'],
      ['extension_status', 'extensions', 'none'],
      ['describe_api', 'extensions', 'none'],
      ['list_events', 'extensions', 'none'],
      ['events_since', 'extensions', 'none'],
      ['report_result', 'studio', 'required'],
      ['minimap_sessions', 'mail', 'none'],
      ['minimap_status', 'mail', 'none'],
      ['minimap_send', 'mail', 'required']
    ])
    const send = built.list().find((tool) => tool.name === 'minimap_send')
    expect(send?.inputSchema).toMatchObject({ type: 'object', required: ['text', 'targets'] })
    const studio = built.list().find((tool) => tool.name === 'report_result')
    expect(studio?.inputSchema).toMatchObject({ required: ['task', 'feedback', 'change'] })
  })

  it('ruft ein lesendes Werkzeug der Erweiterung direkt und gibt die Antwort als JSON zurück', async () => {
    const built = await registry()
    expect(await call(built, 'validate_manifest')).toEqual({
      kind: 'result',
      result: { text: JSON.stringify({ tool: 'validate_manifest', valid: true }) }
    })
    expect(built.fake.calls).toEqual([{ source: 'extensions', name: 'validate_manifest', input: {} }])
  })

  it('ruft ein schreibendes Werkzeug erst nach der Freigabe; ein Grund kommt als Fehlertext zurück', async () => {
    const built = await registry()
    const step = await call(built, 'build_extension')
    expect(built.fake.calls).toEqual([])
    expect(await applied(step)).toEqual({ text: 'refused: build-failed\n{"tail":"Fehler"}', failed: true })
    expect(built.fake.calls.map((item) => item.name)).toEqual(['build_extension'])
  })

  it('meldet `report_result` an das Studio erst nach der Freigabe', async () => {
    const built = await registry()
    const step = await call(built, 'report_result', report)
    expect(await applied(step)).toEqual({ text: JSON.stringify({ recorded: true }) })
    expect(built.fake.calls).toEqual([{ source: 'studio', name: 'report_result', input: report }])
  })

  it('ruft die Mail-Werkzeuge über den Handler der Session mit der Kennung des Aufrufs', async () => {
    const built = await registry()
    expect(await call(built, 'minimap_sessions')).toEqual({
      kind: 'result',
      result: { text: JSON.stringify({ targets: [] }) }
    })
    const id = '22222222-2222-4222-8222-222222222222'
    expect(await call(built, 'minimap_status', { id })).toEqual({
      kind: 'result',
      result: { text: 'refused: permission-required', failed: true }
    })
    const send = { text: 'Bitte prüfen', targets: [{ kind: 'new', name: 'Prüfer' }] }
    const step = await call(built, 'minimap_send', send)
    expect(built.fake.calls.map((item) => item.name)).toEqual(['list', 'status'])
    expect(await applied(step)).toEqual({ text: JSON.stringify({ id: 'auftrag' }) })
    expect(built.fake.calls.at(-1)).toEqual({
      source: 'mail',
      name: 'send',
      input: { kind: 'send', ...send },
      callId: 'call_1'
    })
  })
})

describe('Schnittmenge aus Werkzeug und Session (G28)', () => {
  it('bietet keine Quelle an, deren Recht die Session nicht hat', async () => {
    const fake = fakeLocalToolSources()
    fake.granted.extensions = false
    fake.granted.studio = false
    const { registry: built } = await registry(fake, false)
    expect(built.list()).toEqual([])
    expect(await minimapTools({}, { folder, sessionId })).toEqual([])
  })

  it('prüft das Recht beim Ausführen noch einmal: entzogen heißt `not-granted`, nichts geschieht', async () => {
    const built = await registry()
    const step = await call(built, 'scaffold_extension', { name: 'zaehler' })
    built.fake.granted.extensions = false
    expect(await applied(step)).toEqual({ reason: 'not-granted' })
    const studio = await call(built, 'report_result', report)
    built.fake.granted.studio = false
    expect(await applied(studio)).toEqual({ text: 'refused: revoked', failed: true })
  })

  it('ruft ein Mail-Werkzeug ohne Kennung des Aufrufs nicht', async () => {
    const built = await registry()
    expect(await built.registry.call('minimap_sessions', {}, { folder })).toEqual({
      kind: 'result',
      result: { reason: 'failed' }
    })
    expect(built.fake.calls).toEqual([])
  })
})
