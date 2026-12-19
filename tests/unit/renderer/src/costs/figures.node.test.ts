import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { amountFigure, metricFigures, toolRows } from '@src/renderer/src/costs/figures'
import type { MetricsSum } from '@src/shared/claude-data/session-metrics'

afterEach(() => setLanguage('de'))

function metricsSum(overrides: Partial<MetricsSum> = {}): MetricsSum {
  return {
    sessions: 2,
    tools: { Read: 30, Edit: 12, mcp__minimap__open: 3 },
    failedTools: { Edit: 2 },
    changedFiles: ['src/a.ts', 'src/b.ts'],
    outsideFiles: 1,
    prompts: 9,
    turns: 11,
    turnMs: 60_000,
    compactions: {},
    skills: {},
    webSearches: 0,
    webFetches: 0,
    prs: [],
    subagents: 4,
    subagentTypes: { Explore: 4 },
    worktreeSessions: 0,
    reported: { linesAdded: 1200, linesRemoved: 30 },
    reportedSessions: 2,
    missingReported: 0,
    includesOrigin: 0,
    ...overrides
  }
}

describe('Kennzahlen bei der Summe (kosten/06, 12)', () => {
  it('zeigt Werkzeugaufrufe mit Fehlern, Subagenten, Dateien, Zeilen und Prompts', () => {
    expect(metricFigures(metricsSum())).toEqual([
      { value: '45', label: 'Werkzeugaufrufe', note: 'davon 2 fehlgeschlagen' },
      { value: '4', label: 'Subagenten' },
      { value: '2', label: 'geänderte Dateien', note: '1 außerhalb' },
      { value: '+1.200', label: 'Zeilen hinzugefügt' },
      { value: '−30', label: 'Zeilen entfernt' },
      { value: '9', label: 'Prompts' }
    ])
  })

  it('lässt leere Hinweise weg und nennt fehlende Zeilen als unbekannt', () => {
    const figures = metricFigures(metricsSum({ failedTools: {}, outsideFiles: 0, reported: {} }))
    expect(figures.map((figure) => [figure.value, figure.label, figure.note])).toEqual([
      ['45', 'Werkzeugaufrufe', undefined],
      ['4', 'Subagenten', undefined],
      ['2', 'geänderte Dateien', undefined],
      ['–', 'Zeilen unbekannt', undefined],
      ['9', 'Prompts', undefined]
    ])
    setLanguage('en')
    expect(metricFigures(metricsSum())[0]).toEqual({ value: '45', label: 'tool calls', note: '2 of them failed' })
  })

  it('zählt je Werkzeug Aufrufe und Fehler, die meisten zuerst', () => {
    expect(toolRows(metricsSum())).toEqual([
      { name: 'Read', calls: 30, failed: 0 },
      { name: 'Edit', calls: 12, failed: 2 },
      { name: 'mcp__minimap__open', calls: 3, failed: 0 }
    ])
    expect(toolRows(metricsSum({ tools: { B: 1, A: 1 }, failedTools: { C: 1 } }))).toEqual([
      { name: 'A', calls: 1, failed: 0 },
      { name: 'B', calls: 1, failed: 0 },
      { name: 'C', calls: 0, failed: 1 }
    ])
  })

  it('setzt einen Betrag als Wert, ohne Preis ohne Wort dahinter', () => {
    expect(amountFigure({ kind: 'known', usd: 2 }, 'reported')).toEqual({
      value: '2,00\u00a0$',
      label: 'gemeldet',
      amount: { kind: 'known', usd: 2 }
    })
    expect(amountFigure({ kind: 'unknown' }, 'estimated')).toEqual({
      value: 'Preis unbekannt',
      label: '',
      amount: { kind: 'unknown' }
    })
  })
})
