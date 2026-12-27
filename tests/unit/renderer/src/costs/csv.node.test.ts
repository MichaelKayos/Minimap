import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { CSV_COLUMNS, costsCsv, exportNoticeText, isoInZone } from '@src/renderer/src/costs/csv'
import { costContext } from '@src/renderer/src/costs/cost-totals'
import { costsOverview } from '@src/renderer/src/costs/overview'
import { costDataWith, costSession, dayBuckets } from '@tests/fakes/cost-data'
import { folderData, OPUS } from '@tests/fakes/cost-folder'
import { sids } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

function table(text: string): Record<string, string>[] {
  const [head, ...rows] = text.trimEnd().split('\r\n')
  const columns = head!.split(',')
  return rows.map((row) => Object.fromEntries(row.split(',').map((value, index) => [columns[index], value])))
}

function csvOf(range: 7 | 30 | 'all', data = folderData()): string {
  const { context, total } = costsOverview(costContext(data, range))
  return costsCsv(context, total.ids)
}

describe('CSV der Kosten (kosten/06)', () => {
  it('hat die Spalten aus dem Ticket und die Kennzahlen aus 12', () => {
    expect(csvOf(30).split('\r\n')[0]).toBe(CSV_COLUMNS.join(','))
    expect(CSV_COLUMNS).toEqual(
      expect.arrayContaining([
        'session_id',
        'requested_model',
        'reported_usd',
        'estimated_usd',
        'ticket_type',
        'compactions'
      ])
    )
  })

  it('schreibt je Session, Modell, Effort und Tag eine Zeile im Zeitraum, nach Beginn', () => {
    const rows = table(csvOf(30))
    expect(rows.map((row) => [row['session_id'], row['day'], row['model']])).toEqual([
      ['c', '2026-12-18', 'claude-neu-1'],
      ['b', '2026-12-01', OPUS],
      ['a', '2026-12-18', OPUS]
    ])
  })

  it('setzt Zeiten mit Zone, Dauern in Sekunden, Zuordnung ohne Pfade und Kennzahlen', () => {
    const a = table(csvOf(30)).find((row) => row['session_id'] === 'a')!
    expect(a).toMatchObject({
      provider: 'anthropic',
      effort: 'high',
      started_at: '2026-12-18T09:00:00+01:00',
      ended_at: '2026-12-18T10:00:00+01:00',
      runtime_s: '3600',
      model_time_s: '1200',
      input_tokens: '1000000',
      output_tokens: '100000',
      cache_write_tokens: '0',
      cache_read_tokens: '4000000',
      reported_usd: '12',
      estimated_usd: '9.5',
      ticket: '#06 Übersicht; #07 Seiten',
      ticket_type: 'task; bug',
      feature: 'Kosten und Analytics',
      epic: 'Analytics',
      tool_calls: '14',
      failed_tool_calls: '1',
      changed_files: '1',
      lines_added: '40',
      lines_removed: '2',
      prompts: '3',
      turns: '3',
      compactions: '1'
    })
    expect(csvOf('all')).not.toMatch(/kosten\/0|src\/a\.ts/)
  })

  it('lässt den geschätzten Betrag ohne Preis leer und meldet den gemeldeten nur einmal je Session und Modell', () => {
    const data = costDataWith([
      costSession('a', {
        own: dayBuckets(OPUS, ['2026-12-17', 10, 0], ['2026-12-18', 10, 0]),
        reported: {
          kind: 'own',
          cost: { totalCostUSD: 2, byModel: { 'claude-opus-4-5': 2 }, hasUnknownModelCost: false }
        }
      }),
      costSession('c', { own: dayBuckets('claude-neu-1', ['2026-12-18', 10, 0]) })
    ])
    const rows = table(costsCsv(costsOverview(costContext(data, 7)).context, sids('a', 'c')))
    expect(
      rows.map((row) => [row['session_id'], row['day'], row['reported_usd'], row['estimated_usd'] === ''])
    ).toEqual([
      ['a', '2026-12-17', '2', false],
      ['a', '2026-12-18', '', false],
      ['c', '2026-12-18', '', true]
    ])
  })

  it('schreibt gemeldete Beträge von Modellen ohne Antworten (Hintergrund-Haiku) in eine eigene Zeile', () => {
    const data = costDataWith([
      costSession('a', {
        own: dayBuckets(OPUS, ['2026-12-18', 10, 0]),
        reported: {
          kind: 'own',
          cost: {
            totalCostUSD: 2.5,
            byModel: { 'claude-opus-4-5': 2, 'claude-haiku-4-5': 0.5 },
            hasUnknownModelCost: false
          }
        }
      })
    ])
    const rows = table(costsCsv(costsOverview(costContext(data, 7)).context, sids('a')))
    expect(
      rows.map((row) => [row['model'], row['day'], row['input_tokens'], row['reported_usd'], row['estimated_usd']])
    ).toEqual([
      [OPUS, '2026-12-18', '10', '2', expect.any(String)],
      ['claude-haiku-4-5', '', '', '0.5', '']
    ])
    expect(rows.reduce((sum, row) => sum + Number(row['reported_usd'] || 0), 0)).toBe(2.5)
  })

  it('kennzeichnet Abzweigungen: Ursprung enthalten oder abgezogen, als letzte Spalte', () => {
    const cost = { totalCostUSD: 1, byModel: { 'claude-opus-4-5': 1 }, hasUnknownModelCost: false }
    const origin = sids('o')[0]!
    const data = costDataWith([
      costSession('a', {
        own: dayBuckets(OPUS, ['2026-12-18', 10, 0]),
        reported: { kind: 'includes-origin', cost, origin }
      }),
      costSession('b', {
        own: dayBuckets(OPUS, ['2026-12-18', 10, 0]),
        reported: { kind: 'without-origin', cost, origin }
      }),
      costSession('c', { own: dayBuckets(OPUS, ['2026-12-18', 10, 0]), reported: { kind: 'own', cost } })
    ])
    expect(CSV_COLUMNS.at(-1)).toBe('reported_origin')
    const rows = table(costsCsv(costsOverview(costContext(data, 7)).context, sids('a', 'b', 'c')))
    expect(rows.map((row) => [row['session_id'], row['reported_origin']])).toEqual([
      ['a', 'included'],
      ['b', 'subtracted'],
      ['c', '']
    ])
  })

  it('setzt Text mit Trennern in Anführungszeichen und entschärft Formeln', () => {
    const data = folderData()
    data.names.features['kosten'] = { title: '=SUMME(A1), "Kosten"' }
    const line = csvOf(7, data)
      .split('\r\n')
      .find((row) => row.startsWith('a,'))
    expect(line).toContain(`"'=SUMME(A1), ""Kosten"""`)
  })

  it('schreibt Zeitpunkte mit Versatz der Zone, auch im Sommer', () => {
    expect(isoInZone('2026-07-01T12:00:00Z', 'Europe/Berlin')).toBe('2026-07-01T14:00:00+02:00')
    expect(isoInZone('2026-07-01T12:00:00Z', 'UTC')).toBe('2026-07-01T12:00:00+00:00')
    expect(isoInZone('2026-07-01T12:00:00Z', 'Mars/Olympus')).toBe('2026-07-01T12:00:00.000Z')
    expect(isoInZone(undefined, 'UTC')).toBeUndefined()
  })

  it('sagt ruhig, wie der Export ausging', () => {
    expect(exportNoticeText({ kind: 'saved' })).toBe('CSV gespeichert.')
    expect(exportNoticeText({ kind: 'failed', reason: 'denied' })).toBe('Keine Rechte am gewählten Ort.')
    setLanguage('en')
    expect(exportNoticeText({ kind: 'failed', reason: 'unknown' })).toBe('The export failed.')
  })
})
