// Wann eine Entscheidung einen wartenden Workflow-Zweig freigibt (agent-driven-interactions/22, Q47,
// auswahlseiten.md): nur eine strukturierte Antwort mit einer freigebenden Option auf der gezeigten Fassung.
// Ablehnung, eigener Text, Ablauf, Schließen und eine ausstehende Antwort geben nicht frei.
import { describe, expect, it } from 'vitest'
import { decisionVerdict, unspent, type DecisionRelease } from '@src/shared/interactions/decision-release'
import { handOver } from '@src/shared/interactions/handover'
import { closeInteraction, expireIfDue, reviseInteraction } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { sid } from '../../../fakes/session-id'
import { choiceArgs, eid, ok, opened, T0 } from './interactions.testutil'

const release: DecisionRelease = { field: 'optionId', values: ['pilot'] }

const submit = (raw: Record<string, unknown>, base = opened()) => ok(submitResponse(base, raw, T0)).interaction
const answer = (optionId: string, base = opened()) =>
  submit({ eventId: 'e1', version: base.version, kind: 'answer', payload: { optionId } }, base)

describe('Freigabe einer Entscheidung', () => {
  it('gibt mit der freigebenden Option auf der gezeigten Fassung frei', () => {
    expect(decisionVerdict(answer('pilot'), release, T0)).toEqual({ kind: 'released', eventId: 'e1', version: 1 })
  })

  it('wartet, solange die Antwort aussteht', () => {
    expect(decisionVerdict(opened(), release, T0)).toEqual({ kind: 'open', cause: 'pending' })
  })

  it('wartet ohne die Interaktion und gibt nicht frei', () => {
    expect(decisionVerdict(undefined, release, T0)).toEqual({ kind: 'open', cause: 'missing' })
  })

  it('gilt bei eigenem Text nicht als Freigabe, auch nicht als Korrektur einer Freigabe', () => {
    const custom = submit({ eventId: 'e1', version: 1, kind: 'custom_answer', payload: { text: 'pilot' } })
    expect(decisionVerdict(custom, release, T0)).toEqual({ kind: 'open', cause: 'custom_answer' })
    const corrected = submit(
      { eventId: 'e2', version: 1, kind: 'correction', supersedes: 'e1', payload: { text: 'Doch lieber nicht' } },
      answer('pilot')
    )
    expect(corrected.state).toBe('answered')
    expect(decisionVerdict(corrected, release, T0)).toEqual({ kind: 'open', cause: 'custom_answer' })
  })

  it('folgt einer Korrektur zur freigebenden Option', () => {
    const corrected = submit(
      { eventId: 'e2', version: 1, kind: 'correction', supersedes: 'e1', payload: { answer: { optionId: 'pilot' } } },
      answer('all')
    )
    expect(decisionVerdict(corrected, release, T0)).toEqual({ kind: 'released', eventId: 'e2', version: 1 })
  })

  it('lehnt bei einer anderen Option ab', () => {
    expect(decisionVerdict(answer('all'), release, T0)).toEqual({ kind: 'refused', cause: 'other_choice' })
  })

  it('lehnt nach Ablehnung, Ablauf und Schließen ab', () => {
    const declined = submit({ eventId: 'e1', version: 1, kind: 'declined', payload: {} })
    expect(decisionVerdict(declined, release, T0)).toEqual({ kind: 'refused', cause: 'declined' })
    const due = opened({ ...choiceArgs, expiresAt: new Date(T0 + 1000).toISOString() })
    expect(decisionVerdict(due, release, T0 + 1000)).toEqual({ kind: 'refused', cause: 'expired' })
    const expired = expireIfDue(due, T0 + 1000, eid('x1'))?.interaction
    expect(decisionVerdict(expired, release, T0 + 1000)).toEqual({ kind: 'refused', cause: 'expired' })
    const closed = ok(closeInteraction(answer('pilot'), { revision: 2, reason: 'cancelled' }, eid('c1'))).interaction
    expect(decisionVerdict(closed, release, T0)).toEqual({ kind: 'refused', cause: 'closed' })
  })

  it('behält eine Freigabe vor dem Ablaufdatum, auch wenn der Workflow sie erst danach liest', () => {
    const due = opened({ ...choiceArgs, expiresAt: new Date(T0 + 1000).toISOString() })
    expect(decisionVerdict(answer('pilot', due), release, T0 + 5000)).toEqual({
      kind: 'released',
      eventId: 'e1',
      version: 1
    })
  })

  it('zählt eine Antwort auf eine frühere Fassung nicht', () => {
    const content = { ...choiceArgs.content, question: 'Wer testet jetzt zuerst?' }
    const revised = ok(reviseInteraction(answer('pilot'), { baseVersion: 1, content }, T0))
    expect(revised.version).toBe(2)
    expect(decisionVerdict(revised, release, T0)).toEqual({ kind: 'open', cause: 'pending' })
    expect(decisionVerdict(answer('pilot'), { ...release, version: 2 }, T0)).toEqual({
      kind: 'open',
      cause: 'other_version'
    })
  })

  it('gibt durch eine Übergabe allein nicht frei', () => {
    const handed = ok(handOver(opened(), { principal: 'agent:pruefer', sessionId: sid('session-c') }, false))
    expect(decisionVerdict(handed, release, T0)).toEqual({ kind: 'open', cause: 'pending' })
  })

  it('nimmt nur Entscheidungen, keine Berichte', () => {
    const report = { ...answer('pilot'), purpose: 'report' as const }
    expect(decisionVerdict(report, release, T0)).toEqual({ kind: 'refused', cause: 'not_decision' })
  })

  it('zählt eine verbrauchte Freigabe nicht noch einmal', () => {
    const released = decisionVerdict(answer('pilot'), release, T0)
    expect(unspent(released, ['e1'])).toEqual({ kind: 'open', cause: 'spent' })
    expect(unspent(released, ['e0'])).toEqual(released)
    expect(unspent({ kind: 'open', cause: 'pending' }, ['e1'])).toEqual({ kind: 'open', cause: 'pending' })
  })

  it('gibt bei jeder gesendeten Antwort der gezeigten Fassung frei, nicht bei Ablehnung (Q94)', () => {
    const any: DecisionRelease = { anyAnswer: true }
    expect(decisionVerdict(opened(), any, T0)).toEqual({ kind: 'open', cause: 'pending' })
    expect(decisionVerdict(answer('all'), any, T0)).toEqual({ kind: 'released', eventId: 'e1', version: 1 })
    const custom = submit({ eventId: 'e1', version: 1, kind: 'custom_answer', payload: { text: 'Erst morgen' } })
    expect(decisionVerdict(custom, any, T0)).toEqual({ kind: 'released', eventId: 'e1', version: 1 })
    const declined = submit({ eventId: 'e1', version: 1, kind: 'declined', payload: {} })
    expect(decisionVerdict(declined, any, T0)).toEqual({ kind: 'refused', cause: 'declined' })
    const content = { ...choiceArgs.content, question: 'Wer testet jetzt zuerst?' }
    const revised = ok(reviseInteraction(answer('pilot'), { baseVersion: 1, content }, T0))
    expect(decisionVerdict(revised, any, T0)).toEqual({ kind: 'open', cause: 'pending' })
  })
})
