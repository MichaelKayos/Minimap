// Ticket 13: Suche, Lesen und Erstellen aus dem Katalog über den echten MCP-Prozess, das Gateway, den Katalog und
// den Controller über dem Speicher. Fassung und Eingabedaten werden geprüft; eine Anlage aus einer Vorlage ist eine
// gewöhnliche Anlage mit denselben Regeln für Inhalt und Schlüssel, und die Antwort hat die genannte Form.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCatalog, createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { interactionCapabilities } from '@src/shared/interactions/mcp-results'
import { STANDARD_TEMPLATES } from '@src/shared/interactions/templates'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { quickRenderer } from '../../../fakes/quick-renderer'
import { startHarness, type Harness } from './harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
let controller: StoredController
let harness: Harness

beforeEach(async () => {
  let ids = 0
  let events = 0
  controller = createStoredController(
    {
      now: () => T0,
      newId: () => interactionIdFrom(`i${++ids}`)!,
      newEventId: () => eventIdFrom(`e${++events}`)!
    },
    memoryInteractionStore(() => T0).store
  )
  harness = await startHarness(createCatalog({ controller }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const idOf = (structured: Record<string, unknown>): InteractionId => interactionIdFrom(structured['interactionId'])!
const question = {
  question: 'Which database?',
  options: [
    { id: 'pg', label: 'PostgreSQL' },
    { id: 'lite', label: 'SQLite' }
  ]
}

describe('list_templates', () => {
  it('empfiehlt nach dem Ziel des Nutzers und nennt Einsatzfall, Rückgabewert und Verfügbarkeit', async () => {
    const agent = await harness.agent()
    const found = await agent.call('list_templates', { query: 'Selbsttest zum Lernen' })
    expect(found.isError).toBe(false)
    expect(found.structured['recommended']).toMatchObject({ id: 'quiz', version: 2 })
    expect(found.structured['templates']).toEqual([
      expect.objectContaining({
        id: 'quiz',
        goal: 'quiz',
        useCase: expect.any(String),
        returns: { kind: 'quiz_result', fields: expect.any(String) },
        // Lernmodus und Selbsttest setzt der Controller seit 28 um.
        available: true
      })
    ])
  })

  it('listet ohne Anfrage alle elf, filtert nach Ziel und nennt jeden Rückgabewert', async () => {
    const agent = await harness.agent()
    const all = (await agent.call('list_templates', {})).structured['templates'] as Record<string, unknown>[]
    expect(all.map((entry) => entry['id'])).toEqual(STANDARD_TEMPLATES.map((template) => template.id))
    expect(all.every((entry) => (entry['returns'] as { fields: string }).fields.length > 0)).toBe(true)
    // Quiz (Ticket 28) und Bericht (Ticket 30) sind in Fassung 2 verfügbar, damit jede Vorlage.
    expect(all.filter((entry) => entry['available']).map((entry) => entry['id'])).toEqual(
      STANDARD_TEMPLATES.map((template) => template.id)
    )
    const vague = await agent.call('list_templates', { query: 'UI' })
    expect(vague.structured).not.toHaveProperty('recommended')
    const reports = await agent.call('list_templates', { goal: 'report' })
    expect((reports.structured['templates'] as unknown[]).length).toBe(1)
    expect(reports.structured).not.toHaveProperty('recommended')
  })

  // Kriterium 3: Die Empfehlung nennt den Einsatzfall ihrer Vorlage, gerechnet im lokalen Katalog ohne Modell.
  it.each([
    ['Selbsttest zum Lernen', 'quiz'],
    ['Reihenfolge der Prioritäten', 'ranking'],
    ['Varianten vergleichen', 'compare']
  ])('„%s“ empfiehlt %s mit dem Einsatzfall dieser Vorlage, bei jedem Aufruf gleich', async (query, id) => {
    const agent = await harness.agent()
    const template = STANDARD_TEMPLATES.find((each) => each.id === id)!
    const first = await agent.call('list_templates', { query })
    expect(first.structured['recommended']).toEqual({
      id,
      version: template.version,
      useCase: template.useCase
    })
    const [best] = first.structured['templates'] as Record<string, unknown>[]
    expect(best).toMatchObject({ id, useCase: template.useCase })
    const again = await agent.call('list_templates', { query })
    expect(again.structured).toEqual(first.structured)
  })

  it('weist eine andere Hauptversion und unbekannte Ziele ab', async () => {
    const agent = await harness.agent()
    expect((await agent.call('list_templates', { majorVersion: 2 })).structured).toEqual({
      reason: 'unsupported',
      path: '/majorVersion'
    })
    expect((await agent.call('list_templates', { goal: 'kanban' })).structured).toMatchObject({
      reason: 'invalid_input',
      path: '/goal'
    })
  })
})

describe('get_template', () => {
  it('liefert Inhalt, ersetzbare Felder, Rückgabewert mit Beispiel und einen kopierbaren Aufruf', async () => {
    const agent = await harness.agent()
    const read = await agent.call('get_template', { id: 'decision', version: 1 })
    expect(read.structured).toMatchObject({
      id: 'decision',
      version: 1,
      available: true,
      fields: ['question', 'options', 'recommendedId'],
      content: { type: 'choice' },
      returns: { kind: 'answer', example: { optionId: 'pilot' } },
      call: { name: 'create_from_template', arguments: { id: 'decision', version: 1, requestKey: 'decision-1' } }
    })
    const call = read.structured['call'] as { arguments: Record<string, unknown> }
    expect((await agent.call('create_from_template', call.arguments)).isError).toBe(false)
  })

  it('verlangt die genaue Fassung und eine gültige Eingabe', async () => {
    const agent = await harness.agent()
    expect((await agent.call('get_template', { id: 'decision', version: 2 })).structured).toEqual({
      reason: 'unsupported',
      path: '/version'
    })
    expect((await agent.call('get_template', { id: 'kanban', version: 1 })).structured).toEqual({
      reason: 'unsupported',
      path: '/id'
    })
    expect((await agent.call('get_template', { id: 'decision' })).structured).toMatchObject({
      reason: 'invalid_input',
      path: '/version',
      rule: 'required'
    })
  })

  it('das Quiz trägt sein Modell im Inhaltstyp quiz; die Näherung der Fassung 1 gibt es nicht mehr', async () => {
    const agent = await harness.agent()
    const read = await agent.call('get_template', { id: 'quiz', version: 2 })
    expect(read.structured).toMatchObject({ goal: 'quiz', content: { type: 'quiz', quizId: 'agent-knowledge' } })
    expect((await agent.call('get_template', { id: 'quiz', version: 1 })).structured).toEqual({
      reason: 'unsupported',
      path: '/version'
    })
  })
})

describe('create_from_template', () => {
  it('legt die Entscheidung mit eigenen Daten an; die Antwort hat die genannte Form', async () => {
    const agent = await harness.agent()
    const args = { requestKey: 'db-1', id: 'decision', version: 1, data: { ...question, recommendedId: 'lite' } }
    const created = await agent.call('create_from_template', args)
    expect(created.structured).toMatchObject({ state: 'pending', template: { id: 'decision', version: 1 } })
    const id = idOf(created.structured)
    const state = await agent.call('get_state', { interactionId: id })
    expect(state.structured).toMatchObject({ purpose: 'decision', mode: 'blocking', title: 'Which database?' })
    expect(quickRenderer(controller, id).choose('lite')).toMatchObject({ value: { kind: 'answer' } })
    const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0 })
    expect(read.structured).toMatchObject({ event: { kind: 'answer', payload: { optionId: 'lite' } } })
  })

  it('wiederholt mit gleichem Schlüssel und gleichen Daten dieselbe Seite, andere Daten sind conflict', async () => {
    const agent = await harness.agent()
    const args = { requestKey: 'db-1', id: 'decision', version: 1, data: question }
    const first = idOf((await agent.call('create_from_template', args)).structured)
    expect(idOf((await agent.call('create_from_template', { ...args, waitMs: 0 })).structured)).toBe(first)
    const changed = { ...args, data: { ...question, question: 'Which store?' } }
    expect((await agent.call('create_from_template', changed)).structured).toMatchObject({
      reason: 'conflict',
      path: '/requestKey'
    })
    expect(Object.keys(controller.book().interactions)).toEqual([first])
  })

  it('weist fremde Felder und ungültige Daten mit Pfad in data ab, ohne den Schlüssel zu belegen', async () => {
    const agent = await harness.agent()
    const base = { requestKey: 'db-1', id: 'decision', version: 1 }
    expect((await agent.call('create_from_template', { ...base, data: { type: 'compose' } })).structured).toEqual({
      reason: 'invalid_input',
      path: '/data/type',
      rule: 'unknown_field'
    })
    const single = { options: [{ id: 'pg', label: 'PostgreSQL' }] }
    expect((await agent.call('create_from_template', { ...base, data: single })).structured).toMatchObject({
      reason: 'invalid_input',
      path: '/data/options'
    })
    expect((await agent.call('create_from_template', { ...base, version: 3 })).structured).toEqual({
      reason: 'unsupported',
      path: '/version'
    })
    expect(Object.keys(controller.book().interactions)).toEqual([])
    expect((await agent.call('create_from_template', { ...base, data: question })).isError).toBe(false)
  })

  it.each(
    STANDARD_TEMPLATES.filter((template) => template.goal === 'decision').map((template) => [
      template.id,
      template.version
    ])
  )('legt %s aus dem Beispiel an', async (id, version) => {
    const agent = await harness.agent()
    const created = await agent.call('create_from_template', { requestKey: `${id}-1`, id, version })
    expect(created.structured).toMatchObject({ state: 'pending', version: 1 })
  })

  it('das Quiz entsteht als informative Seite ohne offene Frage (Ticket 28)', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_from_template', { requestKey: 'quiz-1', id: 'quiz', version: 2 })
    expect(created.structured).toMatchObject({ state: 'published', template: { id: 'quiz', version: 2 } })
    const state = await agent.call('get_state', { interactionId: idOf(created.structured) })
    expect(state.structured).toMatchObject({ purpose: 'quiz', mode: 'informational' })
  })

  it('der Bericht (Fassung 2, Ticket 30) ist eine informative Seite ohne offene Frage und ohne Zustellauftrag', async () => {
    const agent = await harness.agent()
    expect(
      (await agent.call('create_from_template', { requestKey: 'report-1', id: 'report', version: 1 })).structured
    ).toEqual({ reason: 'unsupported', path: '/version' })
    const created = await agent.call('create_from_template', { requestKey: 'report-1', id: 'report', version: 2 })
    expect(created.structured).toMatchObject({ state: 'published', template: { id: 'report', version: 2 } })
    const id = idOf(created.structured)
    const state = await agent.call('get_state', { interactionId: id })
    expect(state.structured).toMatchObject({ purpose: 'report', mode: 'informational', level: 'quick' })
    expect(controller.deliveries(controller.book().interactions[id]!.owner.environmentId)).toEqual([])
  })

  it('mit einem Controller, der Quiz und Bericht umsetzt, entstehen informative Seiten ohne offene Frage', async () => {
    const full = interactionCapabilities()
    const wide = createStoredController(
      { now: () => T0, newId: () => interactionIdFrom('w1')!, newEventId: () => eventIdFrom('we1')! },
      memoryInteractionStore(() => T0).store,
      { purposes: full.purposes, modes: full.modes, levels: full.levels, contentTypes: full.contentTypes }
    )
    const other = await startHarness(createCatalog({ controller: wide }))
    try {
      const agent = await other.agent()
      const listed = await agent.call('list_templates', { goal: 'quiz' })
      expect(listed.structured['templates']).toEqual([expect.objectContaining({ id: 'quiz', available: true })])
      const created = await agent.call('create_from_template', { requestKey: 'quiz-1', id: 'quiz', version: 2 })
      expect(created.structured).toMatchObject({ state: 'published', template: { id: 'quiz' } })
      const state = await agent.call('get_state', { interactionId: idOf(created.structured) })
      expect(state.structured).toMatchObject({ purpose: 'quiz', mode: 'informational' })
    } finally {
      wide.dispose()
      await other.dispose()
    }
  })
})
