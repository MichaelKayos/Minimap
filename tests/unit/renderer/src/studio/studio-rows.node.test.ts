import { describe, expect, it } from 'vitest'
import type { StudioEntry } from '@src/shared/studio/model'
import { prototypeRows, sessionPresetFor, studioRow, suggestedSession } from '@src/renderer/src/studio/studio-rows'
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

  it('zeigt die Dateien der Designsysteme nicht unter den Prototypen (D9, D14); verknüpfte Prototypen bleiben', () => {
    const ds = 'ds-01m9ka00000000000a'
    const rows = prototypeRows(
      [
        entry({ id: 'pr-01m9k00000000000aa', designSystem: { id: ds, guidanceHash: null } }),
        entry({
          id: 'pr-01m9k00000000000ab',
          name: 'Kundenportal',
          source: { kind: 'file', path: `.minimap/studio/design-systems/${ds}/preview.html` },
          prototypeKind: 'design-system',
          designSystem: { id: ds, guidanceHash: null }
        }),
        { kind: 'newer', file: 'f', version: 'v', id: 'pr-x', name: 'Neu', schemaVersion: 3, openNotes: 0 }
      ],
      []
    )
    expect(rows.map(({ id }) => id)).toEqual(['pr-01m9k00000000000aa', 'pr-x'])
  })

  it('zeigt eine neuere Fassung nur lesbar, mit dem Wort statt der Quelle', () => {
    const row = studioRow(
      { kind: 'newer', file: 'f', version: 'v', id: 'pr-x', name: 'Neu', schemaVersion: 3, openNotes: 0 },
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

describe('Herkunft aus einer Interaktion (agent-driven-interactions/20)', () => {
  it('nennt Version und Zeitpunkt der Kopie; ohne Herkunft keine Zeile', () => {
    const origin = { interactionId: 'i1', version: 3, copiedAt: '2026-12-20T09:00:00.000Z' }
    const row = studioRow(entry({ origin }), [])
    expect(row.origin).toMatch(/^Aus Version 3, /)
    expect(row.fileSource).toBe(true)
    expect(studioRow(entry(), []).origin).toBeUndefined()
    const url = entry({ source: { kind: 'url', origin: 'http://localhost:5173', route: '/' } })
    expect(studioRow(url, []).fileSource).toBe(false)
  })

  // Review B18: Mit Titel nennt die Herkunft die Ausgangsfrage.
  it('nennt die Ausgangsfrage mit ihrem Titel, wenn die Herkunft ihn kennt', () => {
    const origin = { interactionId: 'i1', title: 'Navigation', version: 3, copiedAt: '2026-12-20T09:00:00.000Z' }
    expect(studioRow(entry({ origin }), []).origin).toMatch(/^Aus „Navigation“, Version 3, /)
  })
})

describe('Zustand des Designsystems an der Zeile (design-systems/10, D32)', () => {
  const link = (guidanceHash: string | null) => ({ designSystem: { id: 'ds-1', guidanceHash } })
  const state = (guidanceHash: string | undefined, tokensWaiting: string[] = []) => ({
    systems: [{ id: 'ds-1', folder: '.minimap/studio/design-systems/ds-1', hasPreview: true, guidanceHash }],
    tokensWaiting
  })
  const word = (fields: Parameters<typeof entry>[0], designSystems?: ReturnType<typeof state>) =>
    studioRow(entry(fields), [], designSystems).designWord

  it('zeigt „Designsystem geändert“, wenn der Hash vom Designsystem abweicht oder fehlt', () => {
    expect(word(link('alt'), state('neu'))).toBe('Designsystem geändert')
    expect(word(link(null), state('neu'))).toBe('Designsystem geändert')
  })

  it('zeigt „Tokens warten“ bei aktuellem Hash', () => {
    expect(word({ ...link('neu'), id: 'pr-wartet' }, state('neu', ['pr-wartet']))).toBe('Tokens warten')
  })

  it('lässt „Designsystem geändert“ vor „Tokens warten“ gewinnen', () => {
    expect(word({ ...link('alt'), id: 'pr-wartet' }, state('neu', ['pr-wartet']))).toBe('Designsystem geändert')
  })

  it('lässt Zeilen ohne Designsystem, mit „Aktuell“ oder ohne Stand leer', () => {
    expect(word({}, state('neu', [entry().id]))).toBe('')
    expect(word(link('neu'), state('neu'))).toBe('')
    expect(word(link('alt'))).toBe('')
    expect(word({ designSystem: { id: 'ds-weg', guidanceHash: 'x' } }, state('neu'))).toBe('')
  })
})
