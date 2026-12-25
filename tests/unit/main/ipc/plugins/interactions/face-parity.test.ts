/**
 * Die Operationen der Interaktionsseiten über alle Zugänge der Agenten-API (agenten-zugriff/26): Tor, CLI `minimap` und
 * der Server `minimap` über HTTP und stdio, am echten Haupt-Teil der Erweiterung. `pageInputs` verlangt je Operation eine
 * Eingabe; eine neue ohne Beispiel scheitert beim Übersetzen. Die Operationen des Kerns prüft
 * `tests/unit/main/app/face-parity.test.ts`.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { allRefuse, FACES, facesOver, type Input } from '@tests/support/agent-api-faces'
import { app, content, IDS, P, type Id } from './operations.testutil'

const ending: (() => unknown)[] = []
afterEach(async () => {
  for (const end of ending.splice(0).reverse()) await end()
})

/** Je Operation der Interaktionsseiten eine Eingabe, in dieser Folge an derselben Frage; `requestKey` macht sie wiederholbar. */
const pageInputs = (interactionId: string): Record<Id, Input> => ({
  'interactions.capabilities': {},
  'interactions.create': { requestKey: 'k1', content },
  'interactions.update': {
    ...{ requestKey: 'u1', interactionId, baseVersion: 1 },
    content: { ...content, question: 'Wer?' }
  },
  'interactions.wait': { interactionId, afterSequence: 0 },
  'interactions.responses': { interactionId, afterSequence: 0 },
  'interactions.state': { interactionId },
  'interactions.list': {},
  'interactions.close': { requestKey: 'c1', interactionId, revision: 2, reason: 'cancelled' },
  'interactions.templates': { kind: 'component' },
  'interactions.template': { id: 'gibt-es-nicht', version: 1 },
  'interactions.create-from-template': { requestKey: 't1', id: 'gibt-es-nicht', version: 1 },
  'interactions.docs': { path: 'index' },
  'interactions.define-component': {
    ...{ requestKey: 'd1', action: 'validate' },
    definition: {
      ...{ id: 'temperatur', version: 1, title: 'Temperatur' },
      fields: [{ id: 'wert', kind: 'number', label: 'Wert' }]
    }
  }
})

describe('Operationen der Interaktionsseiten, nur für eigene Läufe (agenten-zugriff/26)', () => {
  it('derselbe Lauf bekommt über alle Zugänge dieselbe Antwort, auch einen Grund mit Einzelheit', async () => {
    const { gate, tokens, run } = app()
    const lauf = run()
    const { facesOf } = await facesOver(gate, { sessions: tokens, clients: { recognize: () => undefined } }, P, ending)
    const faces = await facesOf({ agentToken: lauf.agentToken })
    const { interactionId } = await lauf.value('interactions.create', { requestKey: 'k1', content })
    const inputs = pageInputs(String(interactionId))
    for (const id of IDS) {
      const first = await faces.gate(id, inputs[id])
      const unknown = 'id' in inputs[id]
      expect(first, id).toMatchObject(unknown ? { ok: false, detail: { path: '/id' } } : { ok: true })
      for (const face of FACES) expect(await faces[face](id, inputs[id]), `${face} ${id}`).toEqual(first)
    }
  })

  it('eine Session ohne Lauf bekommt überall no-access', async () => {
    const { gate, tokens, run } = app()
    const { facesOf } = await facesOver(gate, { sessions: tokens, clients: { recognize: () => undefined } }, P, ending)
    const faces = await facesOf({ agentToken: run(undefined, null).agentToken })
    const inputs = pageInputs('i1')
    for (const id of IDS) await allRefuse(faces, id, inputs[id], 'no-access')
  })
})
