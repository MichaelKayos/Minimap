import { describe, expect, it } from 'vitest'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import {
  applyAllIds,
  applyDelivery,
  applyPlan,
  applyTally,
  barActions,
  barWords,
  offersApply,
  outcomeOf,
  prototypeBar
} from '@src/renderer/src/studio/design-system-apply'

const proto = 'pr-01m9fh5nt0garhjtdh'
const ds = 'ds-01m9ka00000000000a'

const record = (id: string, extra: Partial<HandoffRecord> = {}) =>
  ({
    id,
    prototype: proto,
    state: 'sent',
    apply: { designSystem: ds, guidanceHash: 'h2' },
    ...extra
  }) as Pick<HandoffRecord, 'id' | 'prototype' | 'state' | 'outcome' | 'apply'>

describe('Plan der Vorschau je Session (D27)', () => {
  it('senden bei frei, einreihen bei läuft und braucht dich, fortsetzen bei beendet oder außerhalb der App, ohne Session übersprungen', () => {
    expect(applyPlan({ status: 'free', location: 'app' })).toBe('send')
    expect(applyPlan({ status: 'running', location: 'app' })).toBe('enqueue')
    expect(applyPlan({ status: 'needs-you', location: 'app' })).toBe('enqueue')
    expect(applyPlan({ status: 'ended', location: 'app' })).toBe('resume')
    expect(applyPlan({ status: 'free', location: 'terminal' })).toBe('resume')
    expect(applyPlan(undefined)).toBe('skip')
  })
})

describe('Stand eines „Übernehmen“-Auftrags', () => {
  it('zählt nur der jüngste für den aktuellen Hash', () => {
    const list = [
      record('ho-neu', { state: 'waiting' }),
      record('ho-alt', { apply: { designSystem: ds, guidanceHash: 'h1' } })
    ]
    expect(applyDelivery(list, proto, 'h2')).toEqual({ id: 'ho-neu', state: 'waiting' })
    expect(applyDelivery(list, proto, 'h1')).toEqual({ id: 'ho-alt', state: 'sent' })
    expect(applyDelivery(list, proto, 'h3')).toBeUndefined()
    expect(applyDelivery(list, proto, undefined)).toBeUndefined()
  })

  it('verworfene, Rückmeldungs-Aufträge und abgebrochene Läufe ohne Hash zählen nicht', () => {
    expect(applyDelivery([record('ho-a', { state: 'discarded' })], proto, 'h2')).toBeUndefined()
    expect(applyDelivery([record('ho-a', { apply: undefined })], proto, 'h2')).toBeUndefined()
    expect(applyDelivery([record('ho-a', { outcome: 'interrupted' })], proto, 'h2')).toBeUndefined()
    expect(applyDelivery([record('ho-a', { state: 'held' })], proto, 'h2')).toEqual({ id: 'ho-a', state: 'held' })
  })
})

describe('Leiste am Prototyp (D17, D23, D30)', () => {
  const facts = {
    ignored: false,
    relation: 'changed' as const,
    tokensWaiting: false,
    delivery: undefined,
    hasSession: true
  }

  it('geändert: mit oder ohne Session, zurückgehalten als Wort daneben', () => {
    expect(prototypeBar(facts)).toEqual({ kind: 'changed', held: false, hasSession: true })
    expect(prototypeBar({ ...facts, hasSession: false })).toEqual({ kind: 'changed', held: false, hasSession: false })
    expect(prototypeBar({ ...facts, delivery: { id: 'ho-a', state: 'held' } })).toMatchObject({ held: true })
  })

  it('Wartet mit dem Auftrag für „Zurückhalten“, Gesendet bis das Ergebnis den Hash setzt', () => {
    expect(prototypeBar({ ...facts, delivery: { id: 'ho-a', state: 'waiting' } })).toEqual({
      kind: 'waiting',
      handoff: 'ho-a'
    })
    expect(prototypeBar({ ...facts, delivery: { id: 'ho-a', state: 'sent' } })).toEqual({ kind: 'sent' })
    expect(prototypeBar({ ...facts, relation: 'current', delivery: { id: 'ho-a', state: 'sent' } })).toEqual({
      kind: 'current'
    })
  })

  it('Ignoriert geht vor, Tokens warten nur ohne Änderung, ohne Verknüpfung nichts', () => {
    expect(prototypeBar({ ...facts, ignored: true })).toEqual({ kind: 'ignored' })
    expect(prototypeBar({ ...facts, relation: 'current', tokensWaiting: true })).toEqual({ kind: 'tokens-waiting' })
    expect(prototypeBar({ ...facts, relation: undefined })).toEqual({ kind: 'current' })
  })
})

describe('„Auf alle übernehmen (n)“ (D27)', () => {
  it('zählt nur geänderte Prototypen mit Session und ohne Auftrag unterwegs', () => {
    const rows = [
      { id: 'a', state: 'changed', hasSession: true },
      { id: 'b', state: 'changed', hasSession: false },
      { id: 'c', state: 'current', hasSession: true },
      { id: 'd', state: 'changed', hasSession: true, delivery: { id: 'ho', state: 'waiting' as const } },
      { id: 'e', state: 'changed', hasSession: true, delivery: { id: 'ho', state: 'held' as const } },
      { id: 'f', state: 'tokens-waiting', hasSession: true }
    ]
    expect(applyAllIds(rows)).toEqual(['a', 'e'])
    expect(offersApply('changed', undefined)).toBe(true)
    expect(offersApply('changed', { id: 'ho', state: 'sent' })).toBe(false)
  })
})

describe('Ergebniszeile', () => {
  it('zählt gesendet, wartet, ohne Session und nicht gesendet', () => {
    const outcomes = [outcomeOf('sent'), outcomeOf('sent'), outcomeOf('waiting'), 'skipped' as const, outcomeOf('held')]
    expect(applyTally(outcomes)).toEqual({ sent: 2, waiting: 1, skipped: 1, failed: 1 })
  })
})

describe('Wörter und Aktionen der Leiste', () => {
  it('geändert: „Ignorieren“ und „Übernehmen“, ohne Session „Neue Session …“; offene Vorschau blendet beides aus', () => {
    const changed = { kind: 'changed' as const, held: true, hasSession: false }
    expect(barWords(changed, false)).toEqual(['changed', 'held', 'no-session'])
    expect(barActions(changed, false)).toEqual(['ignore', 'new-session'])
    expect(barActions({ ...changed, hasSession: true }, false)).toEqual(['ignore', 'apply'])
    expect(barWords(changed, true)).toEqual([])
    expect(barActions(changed, true)).toEqual([])
  })

  it('Ignoriert mit „Rückgängig“, Wartet mit „Zurückhalten“, Gesendet und Tokens warten ohne Aktion', () => {
    expect([barWords({ kind: 'ignored' }, false), barActions({ kind: 'ignored' }, false)]).toEqual([
      ['ignored'],
      ['undo']
    ])
    const waiting = { kind: 'waiting' as const, handoff: 'ho-a' }
    expect([barWords(waiting, false), barActions(waiting, false)]).toEqual([['waiting'], ['hold']])
    expect([barWords({ kind: 'sent' }, false), barActions({ kind: 'sent' }, false)]).toEqual([['sent'], []])
    expect(barWords({ kind: 'tokens-waiting' }, false)).toEqual(['tokens-waiting'])
    expect(barWords({ kind: 'current' }, false)).toEqual([])
  })
})
