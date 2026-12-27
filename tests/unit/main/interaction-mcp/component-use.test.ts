// Ticket 60 (E12): eigene Komponenten ohne Zusatzcode verwenden, über den echten MCP-Prozess, das Gateway und die
// Schichten wie in der App (Doku, Komponenten, Katalog, Verwendungen, Controller über dem Speicher). Definition aus
// der Fixture (dieselbe wie `quick.mjs define`), Aufruf wie `quick.mjs component`.
import release from '@fixtures/agent-driven-interactions/components/release-check.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createCatalog,
  createComponentLibrary,
  createComponents,
  createComponentUses,
  createDocs,
  createStoredController,
  type StoredController
} from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { frameQuestionOf } from '@src/shared/interactions/frame-question'
import { memoryAppData } from '../../../fakes/app-data'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionB, startHarness, type Harness } from './harness'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const T0 = Date.parse('2026-12-20T10:00:00Z')
let controller: StoredController
let harness: Harness

const use = (requestKey: string, subject: string, version = 1) => ({
  requestKey,
  content: { type: 'component', componentId: 'release.check', version, inputs: { subject } }
})
const next = {
  ...release.definition,
  version: 2,
  fields: [...release.definition.fields, { id: 'date', kind: 'text', label: 'Termin' }]
}

function layers(inner: InteractionController, library: ReturnType<typeof createComponentLibrary>) {
  // Wie in `parts.ts`: Doku vor den Komponenten vor dem Katalog vor den Verwendungen vor dem Controller.
  const uses = createComponentUses({ controller: inner, library })
  return createDocs({ controller: createComponents({ controller: createCatalog({ controller: uses }), library }) })
}

beforeEach(async () => {
  let ids = 0
  controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom(`i${++ids}`)!, newEventId: () => eventIdFrom(`e${ids}`)! },
    memoryInteractionStore(() => T0).store
  )
  const library = createComponentLibrary({
    stored: interactionProfileOf(memoryAppData().appData).components,
    sameEnvironment: (a, b) => a === b
  })
  harness = await startHarness(layers(controller, library))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

const shownFields = (id: string) =>
  frameQuestionOf(controller.book().interactions[id]!)?.compose?.map((leaf) => leaf.id)

describe('Verwendung einer eigenen Komponente (Ticket 60)', () => {
  it('zwei Verwendungen derselben Version haben getrennte IDs und leere Erstantworten', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const first = await agent.call('create_interaction', use('pilot-montag-1', 'Pilotstart am Montag'))
    const second = await agent.call('create_interaction', use('rollout-freitag-1', 'Rollout am Freitag'))
    expect(first).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    expect(second).toMatchObject({ isError: false, structured: { state: 'pending', version: 1 } })
    const ids = [first.structured['interactionId'], second.structured['interactionId']]
    expect(new Set(ids).size).toBe(2)
    for (const interactionId of ids) {
      const page = await agent.call('get_response', { interactionId, afterSequence: 0 })
      expect(page.structured).toMatchObject({ events: [], cursor: 0 })
    }
    const book = controller.book().interactions
    expect(book[String(ids[0])]?.title).toBe('Pilotstart am Montag')
    expect(book[String(ids[1])]?.title).toBe('Rollout am Freitag')
    // Der gespeicherte Inhalt hält die Definition fest; dem Agenten zeigt get_state ihn nicht.
    expect(book[String(ids[0])]?.content).toMatchObject({ definition: release.definition })
    const state = await agent.call('get_state', { interactionId: ids[0] })
    expect(state.structured).not.toHaveProperty('content')
  })

  // Der Teil, den die E2E-Journey über die App-Daten spielt: derselbe gespeicherte Inhalt, bis zum bestätigten Ereignis.
  it('von define_component bis zur bestätigten Antwort; gespeichert ist der Aufruf mit der Definition', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const created = await agent.call('create_interaction', use('pilot-montag-1', 'Pilotstart am Montag'))
    const id = String(created.structured['interactionId'])
    expect(controller.book().interactions[id]?.content).toEqual({
      ...use('', 'Pilotstart am Montag').content,
      definition: release.definition
    })
    const payload = { componentId: 'release.check', version: 1, values: { decision: 'hold', reason: 'Test fehlt' } }
    const sent = controller.submit(interactionIdFrom(id)!, { eventId: 'e-senden', version: 1, kind: 'answer', payload })
    expect(sent).toMatchObject({ value: { payload } })
    const read = await agent.call('get_response', { interactionId: id, afterSequence: 0, ackThrough: 1 })
    expect(read.structured).toMatchObject({ acknowledged: 1, events: [{ kind: 'answer', payload }] })
    expect(controller.book().interactions[id]).toMatchObject({ acknowledged: 1, events: [{ payload }] })
  })

  it('die ursprüngliche Fassung bleibt nach einer neuen Version verfügbar, ohne stille Umstellung', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const old = await agent.call('create_interaction', use('alt-1', 'Pilotstart am Montag'))
    await agent.call('define_component', { ...release, requestKey: 'release-check-2', definition: next })
    const oldId = String(old.structured['interactionId'])
    expect(shownFields(oldId)).toEqual(['decision', 'reason', 'todo'])
    const again = await agent.call('create_interaction', use('alt-2', 'Zweiter Pilot'))
    expect(shownFields(String(again.structured['interactionId']))).toEqual(['decision', 'reason', 'todo'])
    const newer = await agent.call('create_interaction', use('neu-1', 'Pilot mit Termin', 2))
    expect(shownFields(String(newer.structured['interactionId']))).toEqual(['decision', 'reason', 'todo', 'date'])
    const answer = {
      eventId: 'e-alt',
      version: 1,
      kind: 'answer',
      payload: { componentId: 'release.check', version: 1, values: { decision: 'hold', reason: 'Test fehlt' } }
    }
    expect(controller.submit(interactionIdFrom(oldId)!, answer)).toMatchObject({ value: { payload: answer.payload } })
  })

  it('weist unbekannte IDs und Versionen geschlossen ab, auch aus einer anderen Umgebung', async () => {
    const agent = await harness.agent()
    expect((await agent.call('create_interaction', use('k1', 'Pilot'))).structured).toEqual({
      reason: 'unsupported',
      path: '/content/componentId'
    })
    await agent.call('define_component', release)
    expect((await agent.call('create_interaction', use('k2', 'Pilot', 3))).structured).toMatchObject({
      reason: 'unsupported',
      path: '/content/version'
    })
    expect(controller.book().interactions).toEqual({})
    // Eine andere Umgebung sieht die Definition nicht: gleich wie eine unbekannte.
    const library = createComponentLibrary({
      stored: interactionProfileOf(memoryAppData().appData).components,
      sameEnvironment: (a, b) => a === b
    })
    const layer = layers(controller, library)
    const signal = new AbortController().signal
    const callerIn = (environmentId: string) => ({
      environmentId,
      principal: 'claude',
      sessionId: sessionB,
      runId: 'r'
    })
    await layer.call(callerIn('/a'), { tool: 'define_component', input: release as never }, signal)
    const create = { tool: 'create_interaction', input: use('k3', 'Pilot') as never } as const
    expect(await layer.call(callerIn('/b'), create, signal)).toEqual({
      reason: 'unsupported',
      path: '/content/componentId'
    })
    expect(await layer.call(callerIn('/a'), create, signal)).toMatchObject({ value: { state: 'pending' } })
  })

  it('nimmt keine Definition, Felder oder Antworten vom Aufruf an', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const base = use('k1', 'Pilot')
    for (const extra of [
      { definition: release.definition },
      { fields: release.definition.fields },
      { values: { decision: 'hold' } },
      { html: '<b>x</b>' }
    ]) {
      const refused = await agent.call('create_interaction', { ...base, content: { ...base.content, ...extra } })
      expect(refused.structured, Object.keys(extra)[0]).toMatchObject({
        reason: 'invalid_input',
        rule: 'unknown_field'
      })
    }
    expect(controller.book().interactions).toEqual({})
  })

  it('eine neue Fassung über update_interaction löst die Definition neu auf; Abschnitte sind gesperrt', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    await agent.call('define_component', { ...release, requestKey: 'release-check-2', definition: next })
    const created = await agent.call('create_interaction', use('k1', 'Pilot'))
    const interactionId = created.structured['interactionId']
    const revised = await agent.call('update_interaction', {
      requestKey: 'k2',
      interactionId,
      baseVersion: 1,
      content: use('k2', 'Pilot mit Termin', 2).content
    })
    expect(revised.structured).toMatchObject({ version: 2 })
    expect(shownFields(String(interactionId))).toEqual(['decision', 'reason', 'todo', 'date'])
    const sections = await agent.call('update_interaction', {
      requestKey: 'k3',
      interactionId,
      baseVersion: 2,
      sections: [{ sectionId: 'decision', content: { id: 'decision', kind: 'text', label: 'Frei' } }]
    })
    expect(sections.structured).toMatchObject({ reason: 'unsupported', path: '/sections' })
  })
})

describe('Angebot im Katalog (Ticket 60)', () => {
  it('nennt component nur, wenn der Controller den Typ umsetzt', async () => {
    const agent = await harness.agent()
    await agent.call('define_component', release)
    const capabilities = (await agent.call('get_capabilities')).structured
    expect(capabilities['contentTypes']).toContain('component')
    const listed = (await agent.call('list_templates', { kind: 'component' })).structured
    expect(listed).toMatchObject({ components: [{ id: 'release.check', available: true }] })

    // Ein Controller ohne den Typ (etwa eine ältere Fassung): Die Definition bleibt lesbar, aber nicht angeboten.
    const without: InteractionController = {
      async call(caller, request, signal) {
        const answer = await controller.call(caller, request, signal)
        if (request.tool !== 'get_capabilities' || 'reason' in answer) return answer
        const value = answer.value as { contentTypes: string[] }
        return { value: { ...value, contentTypes: value.contentTypes.filter((type) => type !== 'component') } }
      }
    }
    const library = createComponentLibrary({
      stored: interactionProfileOf(memoryAppData().appData).components,
      sameEnvironment: (a, b) => a === b
    })
    const other = await startHarness(layers(without, library))
    try {
      const older = await other.agent()
      await older.call('define_component', release)
      expect((await older.call('list_templates', { kind: 'component' })).structured).toMatchObject({
        components: [{ id: 'release.check', available: false }]
      })
      expect(
        (await older.call('get_template', { kind: 'component', id: 'release.check', version: 1 })).structured
      ).toMatchObject({ available: false })
    } finally {
      await other.dispose()
    }
  })
})
