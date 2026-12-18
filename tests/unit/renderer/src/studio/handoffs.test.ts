import { describe, expect, it } from 'vitest'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import {
  handoffStrip,
  latestHandoff,
  newlyReviewed,
  noteResults,
  previewAction,
  runOutcomes
} from '@src/renderer/src/studio/handoffs'
import { sid } from '@tests/fakes/session-id'

const record = (fields: Partial<HandoffRecord> = {}): HandoffRecord => ({
  id: 'ho-01m9k10000000000aa',
  prototype: 'pr-01m9fh5nt0garhjtdh',
  session: sid('kunde'),
  notes: ['an-01m9j631vryj1tbam6'],
  state: 'waiting',
  path: '.minimap/studio/handoffs/ho-01m9k10000000000aa.md',
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z',
  ...fields
})

describe('Knopf der Vorschau', () => {
  it('„Senden“ bei frei, „Einreihen“ bei läuft und braucht dich, sonst erst fortsetzen', () => {
    expect(previewAction({ status: 'free', location: 'app' })).toBe('send')
    expect(previewAction({ status: 'running', location: 'app' })).toBe('enqueue')
    expect(previewAction({ status: 'needs-you', location: 'app' })).toBe('enqueue')
    expect(previewAction({ status: 'ended', location: 'nowhere' })).toBe('resume')
    expect(previewAction({ status: 'free', location: 'terminal' })).toBe('resume')
    expect(previewAction(undefined)).toBe('resume')
    // Frei, aber im Hintergrund ohne die App: Getippt wird nur in ein angehängtes Terminal.
    expect(previewAction({ status: 'free', location: 'background' })).toBe('resume')
  })
})

describe('Zeile über der Liste', () => {
  it('Wartet in Amber mit „Zurückhalten“; Zurückgehalten mit „Verwerfen“ und „Senden“; Gesendet ohne Aktion', () => {
    const running = { status: 'running', location: 'app' } as const
    expect(handoffStrip(record(), running)).toMatchObject({ word: 'waiting', strong: true, actions: ['hold'] })
    expect(handoffStrip(record({ state: 'held' }), running)).toMatchObject({
      word: 'held',
      actions: ['discard', 'deliver']
    })
    expect(handoffStrip(record({ state: 'sent' }), running)).toMatchObject({ word: 'sent', actions: [] })
  })

  it('ein wartender Auftrag an einer beendeten oder nicht angehängten Session: „Verwerfen“, „Fortsetzen und senden“', () => {
    expect(handoffStrip(record(), { status: 'ended', location: 'nowhere' })).toMatchObject({
      word: 'ended',
      actions: ['discard', 'resume']
    })
    expect(handoffStrip(record(), { status: 'free', location: 'background' })).toMatchObject({
      actions: ['discard', 'resume']
    })
  })

  it('zeigt den jüngsten Auftrag des Prototyps, keinen verworfenen', () => {
    const newest = record({ id: 'ho-01m9k10000000000bb', state: 'discarded' })
    expect(latestHandoff([newest, record()], 'pr-01m9fh5nt0garhjtdh')?.id).toBe('ho-01m9k10000000000aa')
    expect(latestHandoff([record()], 'pr-01m9fht620fjwa6c2v')).toBeUndefined()
  })
})

describe('Ergebnis an der Rückmeldung (design-studio/18)', () => {
  const note = 'an-01m9j631vryj1tbam6'
  const older = record({ id: 'ho-01m9k00000000000aa', state: 'sent', reviewed: [note] })
  const newer = record({ state: 'sent', reviewed: [note] })

  it('die Notiz des jüngsten Auftrags, nach dem sie zur Prüfung ging; nie im Prüftab geprüft auf dem Dateiweg', () => {
    const files = [{ id: newer.id, frozen: [], result: { notes: [{ note, agent: { change: 'neu' } }] } }]
    expect(noteResults([newer, older], files).get(note)).toEqual({
      handoff: newer.id,
      agent: { change: 'neu' },
      checkedInTab: false,
      checks: []
    })
    expect(noteResults([older], []).get(note)).toEqual({
      handoff: older.id,
      agent: undefined,
      checkedInTab: false,
      checks: []
    })
    expect(noteResults([record({ state: 'sent' })], files).has(note)).toBe(false)
  })

  it('im Prüftab geprüft erst mit einem Beleg aus dem Prüftab am Auftrag (design-studio/20)', () => {
    const evidence = {
      finding: { kind: 'route' as const, route: '/kunden' },
      passed: true,
      origin: 'http://localhost:5173',
      at: '2026-12-12T10:00:00.000Z',
      viewport: { width: 390, height: 844 }
    }
    const checked = record({ state: 'sent', reviewed: [note], checks: [evidence] })
    expect(noteResults([checked], []).get(note)).toMatchObject({ checkedInTab: true, checks: [evidence] })
  })

  it('Ausgang als Wort nur an zugewiesenen Rückmeldungen nach unterbrochenem oder unbekanntem Lauf', () => {
    expect(runOutcomes([record({ state: 'sent', outcome: 'interrupted' })]).get(note)).toBe('interrupted')
    expect(runOutcomes([record({ state: 'sent', outcome: 'done' })]).size).toBe(0)
    expect(runOutcomes([record({ state: 'sent', outcome: 'unknown', reviewed: [note] })]).size).toBe(0)
  })

  it('neu geprüft: die Prototypen, deren Vorschau neu lädt', () => {
    expect([...newlyReviewed([record({ state: 'sent' })], [newer])]).toEqual([newer.prototype])
    expect(newlyReviewed([newer], [newer]).size).toBe(0)
  })
})
