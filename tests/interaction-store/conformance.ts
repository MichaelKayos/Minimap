/**
 * Konformität des Interaktionsspeichers (agent-driven-interactions/06): dieselben
 * Fälle für den Ersatz im Speicher (`tests/fakes/interaction-store.ts`) und den
 * Adapter über den App-Daten. `restart` baut einen neuen Speicher über denselben
 * Daten, wie nach dem Beenden der App; `failWrites` lässt jedes Schreiben scheitern.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { RETENTION_MS, type InteractionStore } from '@src/main/ports/interaction-store'
import { EMPTY_VIEW, type CheckpointView } from '@src/shared/interactions/checkpoint'
import { interactionEventIdSchema, interactionIdSchema } from '@src/shared/interactions/ids'
import {
  openInteraction,
  readCreateRequest,
  reviseInteraction,
  type Interaction
} from '@src/shared/interactions/interaction'
import { submitResponse, type Submitted } from '@src/shared/interactions/responses'
import { sid } from '../fakes/session-id'

export interface StoreHarness {
  store: InteractionStore
  restart(): InteractionStore
  failWrites(on: boolean): void
  /** Stellt die Uhr des Speichers um `ms` vor. */
  advance(ms: number): void
}

export const ENV = '/projekte/alpha'
export const T0 = Date.parse('2026-12-17T10:00:00Z')
export const iid = (text: string) => v.parse(interactionIdSchema, text)
export const eid = (text: string) => v.parse(interactionEventIdSchema, text)

const owner = { environmentId: ENV, principal: 'claude:run-1', sessionId: sid('session-a') }

/** Eine offene Auswahlfrage mit Nutzschema. */
export function opened(id = 'i1'): Interaction {
  const request = readCreateRequest({
    requestKey: `create-${id}`,
    content: {
      type: 'choice',
      question: 'Wer testet zuerst?',
      options: [
        { id: 'pilot', label: 'Pilotteam' },
        { id: 'all', label: 'Alle' }
      ]
    },
    schema: { type: 'object', properties: { optionId: { enum: ['pilot', 'all'] } }, required: ['optionId'] }
  })
  if ('reason' in request) throw new Error(`Ungültige Testdaten: ${request.reason}`)
  return openInteraction(iid(id), owner, request)
}

/** Die Antwort `optionId` auf `interaction` mit `eventId`. */
export function answered(interaction: Interaction, optionId = 'pilot', eventId = 'e1'): Submitted {
  const submitted = submitResponse(
    interaction,
    { eventId, version: interaction.version, kind: 'answer', payload: { optionId } },
    T0
  )
  if ('reason' in submitted) throw new Error(`Ungültige Antwort: ${submitted.reason}`)
  return submitted
}

/** Eine Ansicht mit Entwürfen in aktiven und inaktiven Zweigen, Quizversuch und Berichtsauswahl. */
export const resumeView: CheckpointView = {
  step: 'rollout',
  branches: {
    active: { rollout: { answers: { optionId: 'pilot' }, confirmed: true } },
    inactive: { legacy: { answers: { keep: true }, confirmed: false } }
  },
  attempt: {
    attemptId: 'a1',
    quizVersion: 2,
    keyFingerprint: 'k.1.2',
    order: ['q3', 'q1'],
    hints: ['q1'],
    answers: { q3: 'b' }
  },
  report: { revision: 4, selected: ['f2'], annotations: { f2: 'Bitte mit Beleg' } }
}

/** Die nächste Fassung von `interaction` mit einer weiteren Option `later`. */
export function revised(interaction: Interaction): Interaction {
  const content = {
    ...interaction.content,
    options: [...(interaction.content['options'] as object[]), { id: 'later', label: 'Später' }]
  }
  const next = reviseInteraction(interaction, { baseVersion: interaction.version, content }, T0)
  if ('reason' in next) throw new Error(`Ungültige Fassung: ${next.reason}`)
  return next
}

/** Legt `interaction` an und beantwortet sie; der Test prüft das Ergebnis selbst. */
export function commitAnswer(store: InteractionStore, interaction = opened(), optionId = 'pilot', eventId = 'e1') {
  const created = store.save(ENV, { interaction, view: EMPTY_VIEW, base: 0 })
  if ('reason' in created) throw new Error(`Anlage gescheitert: ${created.reason}`)
  const { interaction: next, event } = answered(interaction, optionId, eventId)
  return store.commit(ENV, {
    interaction: next,
    event,
    view: EMPTY_VIEW,
    base: interaction.revision,
    recipient: 'claude:run-1'
  })
}

export function interactionStoreConformance(name: string, make: () => StoreHarness): void {
  describe(`Interaktionsspeicher: ${name}`, () => {
    describe('Antwort und Zustellauftrag atomar', () => {
      it('speichert Ereignis, neuen Stand und ausstehenden Auftrag in einem Zug', () => {
        const { store } = make()
        const result = commitAnswer(store)
        expect(result).toMatchObject({
          repeated: false,
          job: { eventId: 'e1', sequence: 1, state: 'stored', attempts: 0 }
        })
        const latest = store.latest(ENV, iid('i1'))
        expect(latest).toMatchObject({ interaction: { revision: 2, state: 'answered' }, losses: [] })
        expect('reason' in latest ? [] : latest.interaction.events.map((event) => event.eventId)).toEqual(['e1'])
        expect(store.pending(ENV)).toMatchObject([{ job: { eventId: 'e1' }, event: { eventId: 'e1', kind: 'answer' } }])
      })

      it('lässt nach gescheitertem Schreiben weder Ereignis noch Stand noch Auftrag zurück', () => {
        const harness = make()
        const interaction = opened()
        harness.store.save(ENV, { interaction, view: EMPTY_VIEW, base: 0 })
        harness.failWrites(true)
        const { interaction: next, event } = answered(interaction)
        const write = { interaction: next, event, view: EMPTY_VIEW, base: 1, recipient: 'claude:run-1' }
        expect(harness.store.commit(ENV, write)).toEqual({ reason: 'unavailable' })
        harness.failWrites(false)
        const store = harness.restart()
        expect(store.latest(ENV, iid('i1'))).toMatchObject({
          interaction: { revision: 1, state: 'pending', events: [] }
        })
        expect(store.pending(ENV)).toEqual([])
      })

      it('Beenden vor dem Empfang: Nach dem Neustart steht derselbe Auftrag aus', () => {
        const harness = make()
        commitAnswer(harness.store)
        harness.store.markAttempt(ENV, iid('i1'), eid('e1'))
        const store = harness.restart()
        expect(store.pending(ENV)).toMatchObject([{ job: { eventId: 'e1', state: 'stored', attempts: 1 } }])
      })

      it('Beenden nach dem Empfang: Nach dem Neustart wird nichts erneut zugestellt', () => {
        const harness = make()
        commitAnswer(harness.store)
        expect(harness.store.acknowledge(ENV, iid('i1'), 1)).toMatchObject({
          delivered: [{ eventId: 'e1', state: 'delivered' }]
        })
        const store = harness.restart()
        expect(store.pending(ENV)).toEqual([])
        expect(store.latest(ENV, iid('i1'))).toMatchObject({ interaction: { acknowledged: 1 } })
      })
    })

    describe('Wiederholung und Bestätigung', () => {
      it('legt für dieselbe eventId mit gleichem Inhalt keinen zweiten Auftrag an', () => {
        const { store } = make()
        commitAnswer(store)
        const { interaction, event } = answered(opened())
        const again = store.commit(ENV, { interaction, event, view: EMPTY_VIEW, base: 1, recipient: 'claude:run-1' })
        expect(again).toMatchObject({ repeated: true, job: { eventId: 'e1' } })
        expect(store.pending(ENV)).toHaveLength(1)
      })

      it('weist dieselbe eventId mit anderem Inhalt als conflict ab', () => {
        const { store } = make()
        commitAnswer(store)
        const { interaction, event } = answered(opened(), 'all')
        const other = store.commit(ENV, { interaction, event, view: EMPTY_VIEW, base: 1, recipient: 'claude:run-1' })
        expect(other).toEqual({ reason: 'conflict' })
        expect(store.pending(ENV)).toMatchObject([{ event: { payload: { optionId: 'pilot' } } }])
      })

      it('zählt Zustellversuche, ohne den Zustand zu ändern', () => {
        const { store } = make()
        commitAnswer(store)
        store.markAttempt(ENV, iid('i1'), eid('e1'))
        expect(store.markAttempt(ENV, iid('i1'), eid('e1'))).toMatchObject({ state: 'stored', attempts: 2 })
      })

      it('setzt erst mit der Bestätigung auf zugestellt; danach ändert ein Versuch nichts mehr', () => {
        const { store } = make()
        commitAnswer(store)
        expect(store.acknowledge(ENV, iid('i1'), 0)).toMatchObject({ delivered: [] })
        expect(store.pending(ENV)).toHaveLength(1)
        store.acknowledge(ENV, iid('i1'), 1)
        expect(store.markAttempt(ENV, iid('i1'), eid('e1'))).toMatchObject({ state: 'delivered', attempts: 0 })
        expect(store.acknowledge(ENV, iid('i1'), 1)).toMatchObject({ delivered: [], interaction: { acknowledged: 1 } })
      })

      it('weist eine Bestätigung über die letzte Sequenz hinaus als conflict ab', () => {
        const { store } = make()
        commitAnswer(store)
        expect(store.acknowledge(ENV, iid('i1'), 2)).toEqual({ reason: 'conflict' })
        expect(store.acknowledge(ENV, iid('i1'), -1)).toEqual({ reason: 'invalid' })
        expect(store.pending(ENV)).toHaveLength(1)
      })

      it('lässt die Bestätigung nur über acknowledge ändern, nicht über einen gespeicherten Stand', () => {
        const { store } = make()
        commitAnswer(store)
        const latest = store.latest(ENV, iid('i1'))
        if ('reason' in latest) throw new Error(latest.reason)
        const acked = { ...latest.interaction, acknowledged: 1 }
        expect(store.save(ENV, { interaction: acked, view: EMPTY_VIEW, base: 2 })).toEqual({ reason: 'conflict' })
        expect(store.pending(ENV)).toHaveLength(1)
        const confirmed = store.acknowledge(ENV, iid('i1'), 1)
        expect(confirmed).toMatchObject({ interaction: { acknowledged: 1, revision: 2 } })
        const stale = { interaction: latest.interaction, view: resumeView, base: 2 }
        expect(store.save(ENV, stale)).toEqual({ reason: 'conflict' })
        expect(store.latest(ENV, iid('i1'))).toMatchObject({ interaction: { acknowledged: 1 } })
      })

      it('weist eine bestätigte Antwort ohne Empfänger als invalid ab', () => {
        const { store } = make()
        const interaction = opened()
        store.save(ENV, { interaction, view: EMPTY_VIEW, base: 0 })
        const { interaction: next, event } = answered(interaction)
        const write = { interaction: next, event, view: EMPTY_VIEW, base: 1, recipient: '' }
        expect(store.commit(ENV, write)).toEqual({ reason: 'invalid' })
        expect(store.pending(ENV)).toEqual([])
      })

      it('weist eine veraltete Basis und ein entferntes Ereignis als conflict ab', () => {
        const { store } = make()
        const interaction = opened()
        commitAnswer(store, interaction)
        expect(store.save(ENV, { interaction, view: EMPTY_VIEW, base: 1 })).toEqual({ reason: 'conflict' })
        expect(store.save(ENV, { interaction: { ...interaction, revision: 3 }, view: EMPTY_VIEW, base: 2 })).toEqual({
          reason: 'conflict'
        })
      })

      it('meldet unbekannte Interaktionen und Aufträge als missing', () => {
        const { store } = make()
        expect(store.latest(ENV, iid('fremd'))).toEqual({ reason: 'missing' })
        expect(store.markAttempt(ENV, iid('fremd'), eid('e1'))).toEqual({ reason: 'missing' })
        expect(store.acknowledge(ENV, iid('fremd'), 0)).toEqual({ reason: 'missing' })
        expect(store.load(ENV)).toEqual({ interactions: [], pending: [], losses: [] })
      })
    })

    describe('Wiederaufnahme ohne private Zwischenstände', () => {
      it('erhält aktive und inaktive Zweige, Versuch und Berichtsauswahl getrennt über einen Neustart', () => {
        const harness = make()
        const interaction = opened()
        harness.store.save(ENV, { interaction, view: EMPTY_VIEW, base: 0 })
        expect(harness.store.save(ENV, { interaction, view: resumeView, base: 1 })).toEqual({
          savedAt: expect.any(Number)
        })
        const latest = harness.restart().latest(ENV, iid('i1'))
        expect(latest).toMatchObject({ view: resumeView, interaction: { revision: 1 } })
      })

      it('stellt nach einem Neustart nur bestätigte Antworten zu, keine Entwürfe der Ansicht', () => {
        const harness = make()
        const interaction = opened()
        harness.store.save(ENV, { interaction, view: resumeView, base: 0 })
        expect(harness.restart().pending(ENV)).toEqual([])
        const { interaction: next, event } = answered(interaction)
        harness.store.commit(ENV, { interaction: next, event, view: resumeView, base: 1, recipient: 'claude:run-1' })
        const pending = harness.restart().pending(ENV)
        expect(pending).toHaveLength(1)
        expect(JSON.stringify(pending)).not.toContain('Bitte mit Beleg')
      })

      it('speichert keinen Stand mit fremden Feldern, etwa einem privaten Zwischenstand', () => {
        const { store } = make()
        const view = { ...resumeView, scratch: { heap: 'privat' } } as unknown as CheckpointView
        expect(store.save(ENV, { interaction: opened(), view, base: 0 })).toEqual({ reason: 'invalid' })
        expect(store.latest(ENV, iid('i1'))).toEqual({ reason: 'missing' })
      })

      it('lässt eine längst erledigte, zugestellte Interaktion nach der Frist weg', () => {
        const harness = make()
        commitAnswer(harness.store)
        harness.store.acknowledge(ENV, iid('i1'), 1)
        harness.store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })
        harness.advance(RETENTION_MS)
        expect(harness.restart().latest(ENV, iid('i1'))).toMatchObject({ interaction: { state: 'answered' } })
        harness.advance(1)
        const store = harness.restart()
        expect(store.latest(ENV, iid('i1'))).toEqual({ reason: 'missing' })
        expect(store.load(ENV)).toMatchObject({ interactions: [{ interaction: { id: 'i2' } }], pending: [] })
        store.save(ENV, { interaction: opened('i3'), view: EMPTY_VIEW, base: 0 })
        expect(harness.restart().latest(ENV, iid('i1'))).toEqual({ reason: 'missing' })
      })

      it('behält eine Interaktion mit ausstehendem Auftrag auch nach der Frist', () => {
        const harness = make()
        commitAnswer(harness.store)
        harness.advance(RETENTION_MS + 1)
        const store = harness.restart()
        expect(store.latest(ENV, iid('i1'))).toMatchObject({ interaction: { state: 'answered' } })
        expect(store.pending(ENV)).toHaveLength(1)
      })

      it('hält Umgebungen getrennt', () => {
        const { store } = make()
        commitAnswer(store)
        expect(store.load('/projekte/beta')).toEqual({ interactions: [], pending: [], losses: [] })
      })
    })

    describe('Versionshistorie (Ticket 17)', () => {
      it('merkt je Fassung einen Schnappschuss, auch über einen Neustart', () => {
        const harness = make()
        const first = opened()
        harness.store.save(ENV, { interaction: first, view: EMPTY_VIEW, base: 0 })
        harness.store.save(ENV, { interaction: first, view: resumeView, base: first.revision })
        const second = revised(first)
        harness.store.save(ENV, { interaction: second, view: EMPTY_VIEW, base: first.revision })
        const versions = harness.restart().versions(ENV, iid('i1'))
        expect('reason' in versions ? versions : versions.map(({ version }) => version)).toEqual([1, 2])
        expect(versions).toMatchObject([{ content: first.content }, { content: second.content }])
      })

      it('behält die Historie nach Antwort und Bestätigung', () => {
        const { store } = make()
        commitAnswer(store)
        store.acknowledge(ENV, iid('i1'), 1)
        expect(store.versions(ENV, iid('i1'))).toMatchObject([{ version: 1 }])
      })

      it('nennt eine unbekannte Interaktion', () => {
        const { store } = make()
        expect(store.versions(ENV, iid('i9'))).toEqual({ reason: 'missing' })
      })
    })
  })
}
