import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { costContext } from '@src/renderer/src/costs/cost-totals'
import { countRows, sessionMetricFigures } from '@src/renderer/src/costs/figures'
import { sessionFigures, sessionPage } from '@src/renderer/src/costs/session-page'
import { scopeData } from '@tests/fakes/cost-scopes'
import { sid, sids } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

const near = (value: number) => Number(value.toFixed(6))
const page = (range: 7 | 30 | 'all' = 30) => sessionPage(costContext(scopeData(), range), sid('a'))!

describe('Die Seite einer Session (kosten/07)', () => {
  it('nennt, wo sie zählt, und ihre Hinweise', () => {
    const shown = page()
    expect(shown.title).toBe('Kosten bauen')
    expect(shown.status).toBe('running')
    expect(shown.tickets).toEqual([
      { id: 'kosten/06.md', title: '#06 Übersicht' },
      { id: 'kosten/07.md', title: '#07 Seiten' }
    ])
    expect(shown.features).toEqual([{ id: 'kosten', title: 'Kosten und Analytics' }])
    expect(shown.epics).toEqual([{ id: 'analytics', title: 'Analytics' }])
    expect(shown.notes.map(({ key }) => key)).toEqual(['shared', 'subagents'])
  })

  it('trennt Modelle der Session und der Subagenten, mit Anteil am Betrag', () => {
    const { models, total } = page()
    expect(models.map(({ model, subagents }) => [model, subagents])).toEqual([
      ['claude-opus-4-5', false],
      ['claude-haiku-4-5', true]
    ])
    expect(near(models[0]!.money.usd)).toBe(9.5)
    expect(near(models[1]!.money.usd)).toBe(0.19)
    expect(near(total.money.usd)).toBe(9.69)
  })

  it('zeigt das angefragte Modell, wenn es abweicht', () => {
    const data = scopeData()
    const a = data.sessions.find(({ sessionId }) => sessionId === 'a')!
    a.own = a.own.map((bucket) => ({ ...bucket, requestedModel: 'claude-opus-5' }))
    const { models } = sessionPage(costContext(data, 30), sid('a'))!
    expect(models[0]?.requestedModel).toBe('claude-opus-5')
    expect(models[1]?.requestedModel).toBeUndefined()
  })

  it('schlüsselt nach Art der Tokens auf, je Art mit ihrem Preis', () => {
    const { tokenKinds } = page()
    const byKind = Object.fromEntries(tokenKinds.map((row) => [row.kind, row]))
    // Eingabe: 1 Mio. Opus (5 $) und 100 000 Haiku (0,10 $)
    expect(near(byKind['input']!.money.usd)).toBe(5.1)
    expect(byKind['input']!.money.tokens).toBe(1_100_000)
    expect(near(byKind['output']!.money.usd)).toBe(2.55)
    expect(near(byKind['cacheRead']!.money.usd)).toBe(2.04)
    expect(byKind['cacheWrite5m']!.money.tokens).toBe(0)
    expect(near(tokenKinds.reduce((sum, row) => sum + row.share, 0))).toBe(1)
  })

  it('zeigt Provider, Effort, den Verlauf über ihre Tage und gestartete Sessions', () => {
    const shown = page()
    expect(shown.providers.map(({ label }) => label)).toEqual(['Anthropic'])
    expect(shown.efforts.map(({ label }) => label)).toEqual(['Hoch'])
    expect(shown.days.map(({ day }) => day)).toEqual(['2026-12-17', '2026-12-18'])
    expect(shown.started.map(({ id }) => id)).toEqual(sids('e'))
    expect(near(shown.startedTotal!.money.usd)).toBe(0.7)
  })

  it('zeigt die Summenzeile mit gemeldetem Betrag, Zeiten und Modellzeit', () => {
    const figures = sessionFigures(page())
    const byLabel = Object.fromEntries(figures.map(({ label, value }) => [label, value.replace(/\u00a0/g, ' ')]))
    expect(byLabel['gemeldet']).toBe('12,00 $')
    expect(byLabel['Laufzeit']).toBe('1 h')
    expect(byLabel['Modellzeit']).toBe('20 min')
    expect(byLabel['Beginn']).toContain('2026')
    const b = sessionFigures(sessionPage(costContext(scopeData(), 30), sid('b'))!)
    const bLabels = Object.fromEntries(b.map(({ label, value }) => [label, value.replace(/\u00a0/g, ' ')]))
    expect(bLabels['Laufzeit']).toBe('1 min, aus Zeitstempeln')
    expect(bLabels['Modellzeit']).toBe('–')
    expect(bLabels['gemeldet']).toBe('–')
  })

  it('zeigt alle Kennzahlen aus kosten/12', () => {
    const text = sessionMetricFigures(page().total.sum.metrics).map(({ value, label, note }) =>
      [value, label, note].filter(Boolean).join(' ')
    )
    expect(text).toEqual([
      '15 Werkzeugaufrufe davon 1 fehlgeschlagen',
      '2 Subagenten',
      '2 geänderte Dateien 1 außerhalb',
      '+40 Zeilen hinzugefügt',
      '−2 Zeilen entfernt',
      '3 Prompts',
      '4 Turns 10 min',
      '1 Verdichtungen auto 1',
      '2 Skills',
      '2 Websuchen',
      '1 Abrufe',
      '1 min Werkzeugzeit',
      '1 Pull Requests',
      'im Worktree'
    ])
    expect(countRows({ Explore: 2, Plan: 3, leer: 0 })).toEqual([
      { name: 'Plan', count: 3 },
      { name: 'Explore', count: 2 }
    ])
  })

  it('kennt eine Session ohne Tokens im Zeitraum und eine unbekannte', () => {
    expect(sessionPage(costContext(scopeData(), 7), sid('b'))?.total.sum.sessions).toBe(0)
    expect(sessionPage(costContext(scopeData(), 30), sid('weg'))).toBeUndefined()
  })

  it('spricht Englisch', () => {
    setLanguage('en')
    const figures = sessionFigures(page())
    expect(figures.map(({ label }) => label)).toContain('model time')
    expect(sessionMetricFigures(page().total.sum.metrics).at(-1)?.label).toBe('in a worktree')
  })
})
