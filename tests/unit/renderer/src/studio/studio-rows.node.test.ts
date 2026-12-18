import { describe, expect, it } from 'vitest'
import type { StudioEntry } from '@src/shared/studio/model'
import { sessionPresetFor, studioRow, suggestedSession } from '@src/renderer/src/studio/studio-rows'
import { feature, session, ticket } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const entry = (
  fields: Partial<Extract<StudioEntry, { kind: 'editable' }>> = {}
): Extract<StudioEntry, { kind: 'editable' }> => ({
  kind: 'editable',
  file: '.minimap/studio/prototypes/pr-01m9k00000000000aa.json',
  version: 'v1',
  id: 'pr-01m9k00000000000aa',
  name: 'Kundenliste',
  createdAt: '2026-12-12T09:00:00.000Z',
  source: { kind: 'file', path: '.scratch/kunden/prototype/liste/clickdummy.html' },
  openNotes: 0,
  ...fields
})

describe('Zeilen des Reiters „Studio“ (design-studio/08, Q17)', () => {
  it('zeigt Name, Quelle, Session mit Statuswort und offene Rückmeldungen', () => {
    const row = studioRow(entry({ session: sid('s-1'), openNotes: 2 }), [
      session({ id: 's-1', title: 'Kunden bauen', status: 'free' })
    ])
    expect(row).toMatchObject({
      name: 'Kundenliste',
      source: '.scratch/kunden/prototype/liste/clickdummy.html',
      session: 'Kunden bauen',
      status: 'free',
      statusWord: expect.any(String),
      openNotes: '2 offen',
      readOnly: false,
      hasSession: true
    })
  })

  it('sagt ohne Quelle und ohne Session das Wort dafür; eine Dev-URL als Adresse', () => {
    expect(studioRow(entry({ source: null }), [])).toMatchObject({
      source: 'ohne Quelle',
      session: 'ohne Session',
      openNotes: ''
    })
    const url = studioRow(entry({ source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } }), [])
    expect(url.source).toBe('http://localhost:5173/kunden')
  })

  it('zeigt eine neuere Fassung nur lesbar, mit dem Wort statt der Quelle', () => {
    const row = studioRow(
      { kind: 'newer', file: 'f', version: 'v', id: 'pr-x', name: 'Neu', schemaVersion: 2, openNotes: 0 },
      []
    )
    expect(row).toMatchObject({ name: 'Neu', source: 'Mit neuerer Version gespeichert', readOnly: true })
  })

  it('belegt „Neue Session“ mit Name und Quelle vor', () => {
    expect(sessionPresetFor(entry()).prompt).toContain('.scratch/kunden/prototype/liste/clickdummy.html')
    expect(sessionPresetFor(entry()).name).toBe('Kundenliste')
  })
})

describe('Vorschlag in „Session zuordnen …“ (Q8)', () => {
  const sessions = [
    session({ id: 's-alt', lastActivity: 1 }),
    session({ id: 's-neu', lastActivity: 5 }),
    session({ id: 's-feature' })
  ]

  it('nimmt zuerst die zugeordnete, dann die Session des Features, dann die jüngste am Ticket', () => {
    expect(suggestedSession(entry({ session: sid('s-alt') }), sessions, [], [])).toBe('s-alt')
    const features = [feature({ id: 'kunden', path: '.scratch/kunden', sessions: ['s-feature'] })]
    expect(suggestedSession(entry(), sessions, features, [])).toBe('s-feature')
    const tickets = [
      ticket({ feature: 'kunden', sessions: ['s-alt'] }),
      ticket({ feature: 'kunden', sessions: ['s-neu', 'weg'] }),
      ticket({ feature: 'andere', sessions: ['s-feature'] })
    ]
    expect(suggestedSession(entry(), sessions, [], tickets)).toBe('s-neu')
  })

  it('schlägt ohne Bereich und ohne bekannte Session nichts vor', () => {
    expect(suggestedSession(entry({ source: null }), sessions, [], [])).toBeUndefined()
    expect(suggestedSession(entry({ session: sid('weg') }), [], [], [])).toBeUndefined()
  })
})
