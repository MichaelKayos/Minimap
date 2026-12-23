// Ticket 53: Der ADR-Entwurf über den Weg aus 38. Die Antwort trägt genau optionId, reason und revisit; die Vorschau
// nennt den Nachteil der gewählten Variante und den Modellstand. Senden, Abbruch, eine Vorschau allein und eine
// veraltete Referenz auf das Modell schreiben keine Datei; nur die bestätigte Übernahme legt den ADR im Testprojekt an.
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createDocumentAdoption } from '@src/main/interaction-frame/document-adoption'
import { createStoredController } from '@src/main/interaction-mcp'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { frameItemOf } from '@src/shared/interactions/frame'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { linkTargetSchema } from '@src/shared/interactions/links'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { memoryFiles } from '../../../fakes/memory-files'
import { sessionA, sessionB } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt' as AbsolutePath
const MODEL = interactionIdFrom('i1')!
const ADR = interactionIdFrom('i2')!
const PATH = adr.bound.content.document.path as EntryPath
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const window = fakePage(1)
const decoder = new TextDecoder()
const bound = { ...adr.bound.content, model: { interactionId: 'i1', version: 1, revision: c4.model.revision } }

/** Architekturseite i1 (angelegt von `modelCaller`) und Entscheidung i2 der Session A mit `content`. */
async function started(content: Record<string, unknown> = bound, modelCaller = caller) {
  let ids = 0
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom(`i${++ids}`)!, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const call = (who: typeof caller, input: unknown) =>
    controller.call(who, v.parse(interactionRequestSchema, input), new AbortController().signal)
  await call(modelCaller, {
    tool: 'create_interaction',
    input: { requestKey: 'a1', content: { type: 'architecture', ...c4.model } }
  })
  await call(caller, { tool: 'create_interaction', input: { requestKey: 'adr-1', content } })
  const files = memoryFiles({ 'docs/adr/README.md': '# ADR\n' })
  const update = vi.spyOn(files, 'update')
  const adoption = createDocumentAdoption({
    files,
    words: () => de.interactions.adoption.record,
    adrWords: () => de.interactions.adr.record,
    interactionOf: (id) => controller.book().interactions[id]
  })
  const interaction = () => controller.book().interactions[ADR]!
  const text = () => {
    const bytes = files.contents().get(PATH)
    return bytes && decoder.decode(bytes)
  }
  return { controller, frame, adoption, interaction, update, text }
}

/** Wählt, begründet und sendet wie im Beispiel. */
function decide(app: Awaited<ReturnType<typeof started>>) {
  for (const [leafId, value] of Object.entries(adr.answer)) app.frame.select(window, ADR, { version: 1, leafId, value })
  return app.frame.send(window, ADR, { action: 'send', version: 1, eventId: eid('s1'), values: adr.answer })
}

const added = (preview: { diff: { hunks: { lines: { kind: string; text: string }[] }[] } }) =>
  preview.diff.hunks.flatMap((hunk) => hunk.lines.filter((line) => line.kind === 'added').map((line) => line.text))

describe('ADR-Entwurf übernehmen', () => {
  it('liefert über den Rückweg genau optionId, reason und revisit und schreibt beim Senden nichts', async () => {
    const app = await started()
    expect(decide(app)).toMatchObject({ state: 'answered' })
    const [event] = app.interaction().events
    expect(event).toMatchObject({ kind: 'answer', version: 1 })
    expect(event?.payload).toEqual(adr.answer)
    expect(Object.keys(event?.payload ?? {})).toEqual(['optionId', 'reason', 'revisit'])
    expect(app.update).not.toHaveBeenCalled()
    expect(app.text()).toBeUndefined()
  })

  it('nennt in der Vorschau Art, Ziel, Nachteil der gewählten Variante und den Modellstand, ohne zu schreiben', async () => {
    const app = await started()
    decide(app)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview).toMatchObject({ kind: 'adr', path: PATH, version: 1, fileVersion: null, adopted: false })
    const lines = added(preview)
    expect(lines).toContain('## CSV-Import')
    expect(lines).toContain(`Modell: Version 1 · Stand ${c4.model.revision}`)
    expect(lines).toContain('Nachteil: Mehr Formate. Zusätzliche Abhängigkeit und Lizenzprüfung.')
    expect(lines).toContain(
      '- **Bibliothek einsetzen** (gewählt): Mehr Formate. Zusätzliche Abhängigkeit und Lizenzprüfung.'
    )
    expect(lines).toContain('Mehr Formate wiegen die zusätzliche Abhängigkeit auf. Lizenz ist MIT.')
    expect(lines).toContain('Nach dem ersten Kundenimport')
    expect(app.update).not.toHaveBeenCalled()
    expect(app.text()).toBeUndefined()
  })

  it('schreibt den ADR erst mit der Übernahme, genau einmal', async () => {
    const app = await started()
    decide(app)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({ written: true })
    expect(app.text()).toMatch(/^<!-- minimap:interaction:i2 -->\n## CSV-Import\n/)
    expect(app.text()).toContain('### Begründung')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({ written: false })
    expect(app.text()?.match(/<!-- minimap:interaction:i2 -->/g)).toHaveLength(1)
  })

  it('schreibt nach einem Abbruch nichts: Ohne Antwort gibt es keinen Entwurf', async () => {
    const app = await started()
    expect(app.frame.send(window, ADR, { action: 'decline', version: 1, eventId: eid('d1') })).toMatchObject({
      state: 'declined'
    })
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual({ reason: 'conflict', path: '/version' })
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({
      reason: 'conflict',
      path: '/version'
    })
    expect(app.update).not.toHaveBeenCalled()
    expect(app.text()).toBeUndefined()
  })

  it('weist eine veraltete Referenz ab, wenn das Modell nach der Vorschau eine neue Fassung bekam', async () => {
    const app = await started()
    decide(app)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    const shown = frameItemOf(app.controller.book().interactions[MODEL]!)!.architecture!
    expect(app.controller.reviseModel(MODEL, { ...shown, title: 'Umbenannt' }, 1)).toMatchObject({
      value: { version: 2 }
    })
    const refused = { reason: 'conflict', path: '/model' }
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual(refused)
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual(refused)
    expect(app.update).not.toHaveBeenCalled()
    expect(app.text()).toBeUndefined()
  })

  it('weist einen anderen Quellstand als die gezeigte Fassung ab', async () => {
    const app = await started({ ...bound, model: { ...bound.model, revision: 'abc1234' } })
    decide(app)
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual({ reason: 'conflict', path: '/model' })
    expect(app.update).not.toHaveBeenCalled()
  })

  it.each([
    ['einer anderen Session', bound, { ...caller, sessionId: sessionB }],
    ['ohne Architekturseite', { ...bound, model: { ...bound.model, interactionId: 'i2' } }, caller],
    ['zu einer unbekannten Frage', { ...bound, model: { ...bound.model, interactionId: 'i9' } }, caller]
  ])('nimmt kein Modell %s an', async (_name, content, modelCaller) => {
    const app = await started(content, modelCaller)
    decide(app)
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual({ reason: 'unauthorized', path: '/model' })
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({
      reason: 'unauthorized',
      path: '/model'
    })
    expect(app.update).not.toHaveBeenCalled()
  })

  it('übernimmt ohne Modell mit dem Wort dafür, ohne Datei gar nicht, und nie in ein verknüpftes Ticket', async () => {
    const { model: _model, ...unbound } = bound
    const app = await started(unbound)
    decide(app)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(added(preview)).toContain('Modell: keines genannt')
    const ticket = v.parse(linkTargetSchema, { kind: 'ticket', path: '.scratch/import/issues/07-csv.md' })
    expect(await app.adoption.preview(app.interaction(), 1, ticket)).toEqual({ reason: 'unsupported', path: '/target' })
    const plain = await started(adr.example.content)
    decide(plain)
    expect(await plain.adoption.preview(plain.interaction(), 1)).toEqual({
      reason: 'unsupported',
      path: '/document/path'
    })
    expect(plain.update).not.toHaveBeenCalled()
  })
})
