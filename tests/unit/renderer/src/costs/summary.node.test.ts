import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { costsBackLink } from '@src/renderer/src/costs/back-link'
import { costContext } from '@src/renderer/src/costs/cost-totals'
import { costsOverview } from '@src/renderer/src/costs/overview'
import { basisFlags, costNotices, metricsText, sumFigures } from '@src/renderer/src/costs/summary'
import { folderData } from '@tests/fakes/cost-folder'
import { sid } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('Summenzeile des Ordners (kosten/06)', () => {
  it('zeigt geschätzten und gemeldeten Betrag, Tokens getrennt, Dauern, Sessions und Kennzahlen', () => {
    const { total } = costsOverview(costContext(folderData(), 30))
    const figures = sumFigures(total).map(({ value, label, note }) =>
      plain([value, label, note].filter(Boolean).join(' '))
    )
    expect(figures).toEqual([
      '10,90 $ + unbekannt geschätzt',
      '12,00 $ gemeldet',
      '6,6 Mio. Tokens',
      '1,3 Mio. Eingabe',
      '100.000 Ausgabe',
      '1 h 1 min Laufzeit 1 Session aus Zeitstempeln',
      '20 min Modellzeit',
      '3 Sessions',
      '14 Werkzeugaufrufe davon 1 fehlgeschlagen',
      '0 Subagenten',
      '1 geänderte Dateien',
      '+40 Zeilen hinzugefügt',
      '−2 Zeilen entfernt',
      '3 Prompts'
    ])
  })

  it('setzt einen Strich, wenn keine Session einen Betrag meldet', () => {
    const { total } = costsOverview(costContext(folderData(), 7))
    const data = folderData()
    data.sessions[0]!.reported = { kind: 'missing' }
    const { total: without } = costsOverview(costContext(data, 7))
    expect(plain(sumFigures(total)[1]?.value ?? '')).toBe('12,00 $')
    expect(sumFigures(without)[1]).toEqual({ value: '–', label: 'gemeldet' })
  })

  it('nennt die Grundlage, Tokens ohne Preis mit Modell und laufende Sessions', () => {
    const data = folderData({ running: [sid('a')] })
    data.names.sessions['a'] = { title: 'Kosten bauen' }
    const { total } = costsOverview(costContext(data, 30))
    expect(basisFlags(total, data)).toEqual({
      prices: { custom: false, asOf: data.prices.builtInAsOf },
      reportedSessions: 1,
      reportedWhole: true,
      unknown: { tokens: 500_000, models: [{ id: 'claude-neu-1', name: 'claude-neu-1' }], all: false },
      running: { kind: 'one', title: 'Kosten bauen' }
    })
  })

  it('sagt, wenn Claude Code einen Preis nicht kennt; in „Alles“ zählen gemeldete Beträge nicht nur ganze Sessions', () => {
    const data = folderData()
    const a = data.sessions.find((one) => one.sessionId === sid('a'))!
    if (a.reported.kind === 'own') a.reported.cost.hasUnknownModelCost = true
    const flags = basisFlags(costsOverview(costContext(data, 'all')).total, data)
    expect(flags).toMatchObject({ reportedSessions: 1, unknownModelCost: true })
    expect(flags).not.toHaveProperty('reportedWhole')
  })

  it('kennt eigene Preise mit ihrem Stand', () => {
    const own = {
      model: 'claude-opus-4-5',
      prices: { input: 1, output: 1, cacheWrite5m: 1, cacheWrite1h: 1, cacheRead: 1, webSearchPer1k: 0 },
      asOf: '2026-12-02',
      own: true as const
    }
    const data = folderData({ prices: { own: [own], invalid: false, builtInAsOf: '2026-12-19' } })
    const { total } = costsOverview(costContext(data, 30))
    expect(basisFlags(total, data).prices).toEqual({ custom: true, asOf: '2026-12-02' })
  })

  it('fasst die Kennzahlen einer Zeile leise in einen Satz', () => {
    const { features } = costsOverview(costContext(folderData(), 30))
    expect(metricsText(features[0]!.total.sum.metrics)).toBe(
      '14 Werkzeugaufrufe (davon 1 fehlgeschlagen) · 0 Subagenten · 1 geänderte Dateien · +40 Zeilen hinzugefügt · −2 Zeilen entfernt · 3 Prompts'
    )
  })
})

describe('Hinweise und Zurück-Link (kosten/06)', () => {
  it('zeigt ruhige Hinweise zu Kostenbuch und Preisen', () => {
    const notices = costNotices({
      book: { state: 'unavailable', rebuiltAt: '2026-12-18T23:30:00Z' },
      prices: { own: [], invalid: true, builtInAsOf: '2026-12-19' },
      timeZone: 'Europe/Berlin'
    })
    expect(notices.map(({ key }) => key)).toEqual(['bookUnavailable', 'bookRebuilt', 'pricesInvalid'])
    expect(notices[1]?.text).toBe('Das Kostenbuch wurde am 19. Dezember 2026 aus den Transkripten neu aufgebaut.')
    expect(
      costNotices({ book: { state: 'stored' }, prices: { own: [], invalid: false, builtInAsOf: '' }, timeZone: 'UTC' })
    ).toEqual([])
  })

  it('führt zurück, woher man kam, sonst zu den Sessions', () => {
    expect(costsBackLink(undefined)).toEqual({ label: 'Sessions', history: false })
    expect(costsBackLink({ kind: 'grid' })).toEqual({ label: 'Sessions', history: true })
    expect(costsBackLink({ kind: 'features' })).toEqual({ label: 'Feature Backlog', history: true })
    expect(costsBackLink({ kind: 'archive' })).toEqual({ label: 'Zurück', history: true })
  })
})
