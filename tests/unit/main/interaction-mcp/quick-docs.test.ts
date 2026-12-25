// Ticket 46: Typauskunft und gezielte Hilfe über den echten MCP-Prozess, das Gateway, die Doku und den Controller
// über dem Speicher. get_capabilities nennt nur Typen mit Handler und die Fassung der Doku; jedes Beispiel aus
// get_docs quick/<typ> legt genau eine Seite an; ein abgewiesener Inhalt nennt Regel und Abschnitt der Doku.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import choice from '@fixtures/agent-driven-interactions/quick/choice.json'
import grilling from '@fixtures/agent-driven-interactions/quick/grilling.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createComponentLibrary,
  createComponents,
  createComponentUses,
  createDocs,
  createStoredController,
  type StoredController
} from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import { isRecord } from '@src/shared/util/as-object'
import { memoryAppData } from '../../../fakes/app-data'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { startHarness, type Harness } from './harness'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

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
  // Wie in der App: eigene Komponenten (Ticket 59) und ihre Verwendungen (Ticket 60) vor dem Controller.
  const library = createComponentLibrary({
    stored: interactionProfileOf(memoryAppData().appData).components,
    sameEnvironment: (a, b) => a === b
  })
  const uses = createComponentUses({ controller, library })
  harness = await startHarness(createDocs({ controller: createComponents({ controller: uses, library }) }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

/** Die elf Basistypen aus quick.mjs all (ohne style und architecture) mit ihren abgewiesenen Inhalten. */
const BASE = { choice, budget, scope, sources, matrix, batch, bug, handoff, grilling, quiz, report }

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})
/** Typen, die ohne Antwort gleich veröffentlicht sind. */
const INFORMATIONAL: ReadonlySet<string> = new Set(['quiz', 'report', 'architecture'])

describe('Typauskunft über MCP', () => {
  it('get_capabilities nennt die Typen mit Handler und die Fassung der Doku', async () => {
    const agent = await harness.agent()
    const capabilities = (await agent.call('get_capabilities')).structured
    expect(capabilities).toMatchObject({ docs: 26, contentTypes: ['custom', ...QUICK_TYPE_NAMES] })
    for (const type of QUICK_TYPE_NAMES)
      expect((await agent.call('get_docs', { path: `quick/${type}` })).isError, type).toBe(false)
  })

  it('jedes Beispiel aus get_docs legt über create_interaction genau eine Seite an', async () => {
    const agent = await harness.agent()
    // Ticket 60: Das Beispiel von quick/component verwendet die Definition aus dem Beispiel von definitions.
    const definitions = (await agent.call('get_docs', { path: 'definitions' })).structured
    const define = recordOf(definitions['example'])
    const saved = await agent.call('define_component', recordOf(define['arguments']))
    expect(saved.structured).toMatchObject({ state: 'saved' })
    for (const type of QUICK_TYPE_NAMES) {
      const doc = (await agent.call('get_docs', { path: `quick/${type}` })).structured
      const call = recordOf(recordOf(doc['example'])['call'])
      const created = await agent.call('create_interaction', recordOf(call['arguments']))
      expect(created, type).toMatchObject({ isError: false, structured: { version: 1 } })
      expect(created.structured['state'], type).toBe(INFORMATIONAL.has(type) ? 'published' : 'pending')
    }
    const listed = (await agent.call('list_interactions')).structured['interactions']
    expect(listed).toHaveLength(QUICK_TYPE_NAMES.length)
  })

  it('choice braucht keinen Katalogabruf und legt bei Wiederholung keine zweite Seite an', async () => {
    const agent = await harness.agent()
    const first = await agent.call('create_interaction', choice.example)
    const again = await agent.call('create_interaction', choice.example)
    expect(first).toMatchObject({ isError: false, structured: { state: 'pending' } })
    expect(again.structured['interactionId']).toBe(first.structured['interactionId'])
    expect((await agent.call('list_interactions')).structured['interactions']).toHaveLength(1)
  })

  it.each(Object.entries(BASE))(
    '%s: jeder abgewiesene Inhalt nennt Pfad, Regel und quick/<typ>',
    async (type, file) => {
      const agent = await harness.agent()
      for (const [index, row] of file.invalid.entries()) {
        const refused = await agent.call('create_interaction', { requestKey: `k${index}`, content: row.content })
        expect(refused, row.name).toMatchObject({
          isError: true,
          structured: { reason: 'invalid_input', path: row.path, rule: row.rule, docs: `quick/${type}` }
        })
      }
      expect((await agent.call('list_interactions')).structured['interactions']).toEqual([])
    }
  )

  it('eine abgewiesene eigene Seite nennt Regel und examples/custom', async () => {
    const agent = await harness.agent()
    const refused = await agent.call('create_interaction', {
      requestKey: 'k1',
      content: { type: 'custom', html: '<p>x</p>', question: { id: 'q', text: 'Q', options: [] }, extra: 1 }
    })
    expect(refused).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', rule: expect.any(String), docs: 'examples/custom' }
    })
  })
})
