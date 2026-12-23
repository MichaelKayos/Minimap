// Ticket 52: Hinweise der Modellprüfung als Auftrag an die Session. Über echten Controller: Die Prüfung nennt Belege
// und Hinweise der gezeigten Fassung; die Vorschau legt kein Ereignis an; nur bestätigte Befunde mit stabiler ID und
// Revision gehen hinaus, mit Sicht und Text; eine erneut empfangene Bestätigung ergibt kein zweites Ereignis. Weder
// Datei noch Ticket werden gelesen oder geschrieben: Der Teil bekommt keinen Dateiweg.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import evidence from '@fixtures/agent-driven-interactions/c4/evidence.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createArchitectureOrder } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { readEvidenceCopy, type EvidenceCopy } from '@src/shared/interactions/c4/evidence'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import type { Interaction } from '@src/shared/interactions/interaction'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const REVISION = c4.model.revision

function copyOf(name: keyof typeof evidence.copies): EvidenceCopy {
  const read = readEvidenceCopy(evidence.copies[name])
  if ('reason' in read) throw new Error('Kopie ungültig')
  return read.copy
}

async function started(copy?: EvidenceCopy) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({
    tool: 'create_interaction',
    input: { requestKey: 'k1', content: { type: 'architecture', ...c4.model } }
  })
  const asked: Interaction[] = []
  const order = createArchitectureOrder({
    controller,
    now: () => T0,
    copyOf: (interaction) => {
      asked.push(interaction)
      return copy
    }
  })
  const interaction = () => controller.book().interactions[I1]!
  const orders = () =>
    interaction().events.filter((event) => event.kind === 'request' && event.payload.action === 'architecture_order')
  return { controller, tool, order, interaction, orders, asked }
}

const picks = [{ id: 'missing_evidence.adapter', note: 'Zeile prüfen' }, { id: 'assumption.mini' }]
const input = (eventId = 'e1', extra: Record<string, unknown> = {}) => ({
  version: 1,
  eventId: eid(eventId),
  viewId: 'component',
  picks,
  text: 'Bitte die Belege der Komponenten prüfen.',
  ...extra
})

describe('Prüfung der gezeigten Fassung', () => {
  it('nennt Revisionen, Belege getrennt nach Zustand und die Hinweise mit stabilen IDs', async () => {
    const app = await started(copyOf('current'))
    const review = app.order.review(app.interaction())
    if ('reason' in review) throw new Error(review.reason)
    expect(review).toMatchObject({ version: 1, evidence: { modelRevision: REVISION, copyRevision: REVISION } })
    expect(review.findings.map((finding) => finding.id)).toContain('missing_evidence.adapter')
    expect(app.asked).toHaveLength(1)
  })

  it('ohne freigegebene Kopie gilt jeder Beleg als ungeprüft', async () => {
    const app = await started()
    const review = app.order.review(app.interaction())
    if ('reason' in review) throw new Error(review.reason)
    expect(review.evidence.copyRevision).toBeUndefined()
    expect(review.evidence.elements.every((one) => one.state === 'assumption' || one.state === 'unchecked')).toBe(true)
  })

  it('weist eine Frage ohne Architekturmodell ab', async () => {
    const app = await started()
    const choice = { ...app.interaction(), content: { type: 'choice', options: [] } }
    expect(app.order.review(choice)).toEqual({ reason: 'unsupported', path: '/interactionId' })
  })
})

describe('Auftrag: Vorschau und Bestätigung', () => {
  it('zeigt Revision, Sicht, nur die bestätigten Befunde und den Text, ohne Ereignis', async () => {
    const app = await started(copyOf('current'))
    const preview = app.order.preview(app.interaction(), input())
    expect(preview).toEqual({
      order: {
        revision: REVISION,
        version: 1,
        viewId: 'component',
        findings: [
          { id: 'assumption.mini', kind: 'assumption', target: 'mini' },
          { id: 'missing_evidence.adapter', kind: 'missing_evidence', target: 'adapter', note: 'Zeile prüfen' }
        ],
        text: 'Bitte die Belege der Komponenten prüfen.'
      },
      sessionId: sessionA,
      repeated: false
    })
    expect(app.orders()).toEqual([])
  })

  it('legt nach Bestätigung genau ein Ereignis an; dieselbe Bestätigung noch einmal kein zweites', async () => {
    const app = await started(copyOf('current'))
    expect(app.order.confirm(app.interaction(), input())).toEqual({ eventId: 'e1', sent: true })
    expect(app.order.confirm(app.interaction(), input('e2'))).toEqual({ eventId: 'e1', sent: false })
    expect(app.order.confirm(app.interaction(), input('e1'))).toEqual({ eventId: 'e1', sent: false })
    expect(app.order.preview(app.interaction(), input('e3'))).toMatchObject({ repeated: true })
    expect(app.orders()).toHaveLength(1)
    expect(app.orders()[0]).toMatchObject({ version: 1, payload: { action: 'architecture_order' } })
    // Eine andere Auswahl ist ein neuer Auftrag.
    expect(app.order.confirm(app.interaction(), input('e4', { picks: [{ id: 'assumption.mini' }] }))).toEqual({
      eventId: 'e4',
      sent: true
    })
    expect(app.orders()).toHaveLength(2)
  })

  it('eine erneut empfangene ältere Bestätigung nach einem neueren Auftrag meldet nichts gesendet (A5)', async () => {
    const app = await started(copyOf('current'))
    expect(app.order.confirm(app.interaction(), input('e1'))).toMatchObject({ sent: true })
    const other = { picks: [{ id: 'assumption.mini' }] }
    expect(app.order.confirm(app.interaction(), input('e2', other))).toMatchObject({ sent: true })
    // Die Bestätigung von e1 kommt noch einmal: Der Controller legt kein Ereignis an, also ging nichts hinaus.
    expect(app.order.confirm(app.interaction(), input('e1'))).toEqual({ eventId: 'e1', sent: false })
    expect(app.orders()).toHaveLength(2)
  })

  it('weist unbekannte und doppelte Befunde, eine fremde Sicht, leeren Text und eine alte Fassung ab', async () => {
    const app = await started(copyOf('current'))
    const shown = app.interaction()
    expect(app.order.preview(shown, input('e1', { picks: [{ id: 'erfunden.x' }] }))).toEqual({
      reason: 'invalid_input',
      path: '/picks/0/id',
      rule: 'known_option'
    })
    expect(app.order.preview(shown, input('e1', { picks: [picks[1], picks[1]] }))).toMatchObject({
      reason: 'invalid_input',
      path: '/picks/1/id',
      rule: 'unique_ids'
    })
    expect(app.order.preview(shown, input('e1', { viewId: 'fehlt' }))).toMatchObject({
      reason: 'invalid_input',
      path: '/viewId',
      rule: 'known_option'
    })
    expect(app.order.preview(shown, input('e1', { picks: [] }))).toMatchObject({ reason: 'invalid_input' })
    expect(app.order.preview(shown, input('e1', { text: '  ' }))).toMatchObject({ reason: 'invalid_input' })
    expect(app.order.confirm(shown, input('e1', { version: 2 }))).toEqual({ reason: 'conflict', path: '/version' })
    expect(app.orders()).toEqual([])
  })

  it('ein Belegbefund, den die Kopie nicht stützt, ist unbekannt: Die Prüfung läuft im Hauptprozess', async () => {
    const app = await started(copyOf('later'))
    expect(app.order.preview(app.interaction(), input())).toMatchObject({
      reason: 'invalid_input',
      path: '/picks/0/id'
    })
    const stale = input('e1', { picks: [{ id: 'stale_evidence.adapter' }] })
    expect(app.order.confirm(app.interaction(), stale)).toEqual({ eventId: 'e1', sent: true })
  })

  it('eine geschlossene Seite nimmt keinen Auftrag mehr an', async () => {
    const app = await started()
    const state = app.interaction()
    await app.tool({
      tool: 'close_interaction',
      input: { requestKey: 'c1', interactionId: 'i1', revision: state.revision, reason: 'cancelled' }
    })
    const done = app.order.confirm(app.interaction(), input('e1', { picks: [{ id: 'assumption.mini' }] }))
    expect(done).toMatchObject({ reason: 'closed' })
    expect(app.orders()).toEqual([])
  })
})
