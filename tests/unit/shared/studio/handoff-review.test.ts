import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { assignedNotes, type HandoffRecord } from '@src/shared/studio/handoff'
import { awaitsOutcome, handoffRoots, notesToReview, outcomeAfter } from '@src/shared/studio/handoff-review'
import { sid } from '@tests/fakes/session-id'

const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'
const session = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
const record = (extra: Partial<HandoffRecord> = {}): HandoffRecord => ({
  id: 'ho-01m9j8wh4r6m9wcn36',
  prototype: 'pr-01m9fh5nt0garhjtdh',
  session,
  notes: [first, second],
  state: 'sent',
  path: '.minimap/studio/handoffs/ho-01m9j8wh4r6m9wcn36.md',
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z',
  ...extra
})
const resultFor = (...notes: string[]) => ({ notes: notes.map((note) => ({ note, agent: { change: 'x' } })) })

describe('Ausgang des Laufs (N11)', () => {
  it('frei direkt nach dem Senden ist noch kein Ende', () => {
    expect(outcomeAfter(undefined, 'free')).toBeUndefined()
    expect(outcomeAfter(undefined, 'running')).toBe('running')
    expect(outcomeAfter('running', 'needs-you')).toBe('running')
    expect(outcomeAfter('running', 'free')).toBe('done')
  })

  it('frei nach einem Abbruch durch den Nutzer ist unterbrochen, nicht erfolgreich', () => {
    expect(outcomeAfter('running', 'free', true)).toBe('interrupted')
    expect(outcomeAfter('running', 'free', false)).toBe('done')
    expect(outcomeAfter(undefined, 'free', true)).toBeUndefined()
    expect(outcomeAfter('running', 'running', true)).toBe('running')
    expect(outcomeAfter('done', 'free', true)).toBe('done')
  })

  it('beendet ohne Ende ist unbekannt; ein Ausgang bleibt', () => {
    expect(outcomeAfter(undefined, 'ended')).toBe('unknown')
    expect(outcomeAfter('running', 'ended')).toBe('unknown')
    expect(outcomeAfter('done', 'ended')).toBe('done')
    expect(outcomeAfter('interrupted', 'running')).toBe('interrupted')
    expect(outcomeAfter('running', undefined)).toBe('running')
  })

  it('nur gesendete Aufträge ohne Ausgang werden beobachtet', () => {
    expect(awaitsOutcome(record())).toBe(true)
    expect(awaitsOutcome(record({ outcome: 'running' }))).toBe(true)
    expect(awaitsOutcome(record({ outcome: 'done' }))).toBe(false)
    expect(awaitsOutcome(record({ state: 'held' }))).toBe(false)
  })
})

describe('Rückmeldungen auf „Zur Prüfung“ (Q15, N11)', () => {
  it('mit Agentennotiz sofort, die übrigen erst nach einem erfolgreichen Lauf', () => {
    expect(notesToReview(record(), resultFor(first))).toEqual([first])
    expect(notesToReview(record({ outcome: 'done' }), undefined)).toEqual([first, second])
  })

  it('unterbrochen oder unbekannt: ohne Notiz bleibt sie zugewiesen', () => {
    expect(notesToReview(record({ outcome: 'interrupted' }), undefined)).toEqual([])
    expect(notesToReview(record({ outcome: 'unknown' }), resultFor(second))).toEqual([second])
  })

  it('jede nur einmal, damit „Wieder öffnen“ bleibt; nicht gesendet: keine', () => {
    expect(notesToReview(record({ outcome: 'done', reviewed: [first] }), resultFor(first))).toEqual([second])
    expect(notesToReview(record({ state: 'waiting' }), resultFor(first))).toEqual([])
  })

  it('zur Prüfung gegangen heißt nicht mehr zugewiesen', () => {
    expect([...assignedNotes([record({ reviewed: [first] })])]).toEqual([second])
  })
})

describe('Auftrag über die ID finden (S8)', () => {
  const env = absolutePath('/projekt')
  const tree = '/projekt-wt'

  it('aktiver Worktree vor dem Hauptordner, auch unter der heutigen ID der Session', () => {
    const later = sid('9f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
    const sessions = [{ id: later, replaces: [session], worktree: tree }]
    expect(handoffRoots(env, [record()], sessions)).toEqual([tree, env])
  })

  it('aufgeräumter Worktree und verworfene Aufträge zählen nicht', () => {
    const sessions = [{ id: session, worktree: tree, worktreeRemoved: true as const }]
    expect(handoffRoots(env, [record()], sessions)).toEqual([env])
    expect(handoffRoots(env, [record({ state: 'discarded' })], [{ id: session, worktree: tree }])).toEqual([env])
  })
})
