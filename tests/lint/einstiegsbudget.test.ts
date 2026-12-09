// Das Budget für den Einstieg der Oberfläche (scripts/quality/entry-budget.json, technik/142):
// die Prüfung selbst, ohne fallow zu starten.
import { describe, expect, it } from 'vitest'
import { entryBudgetProblems, type EntryBudget } from '../../scripts/lib/entry-budget.mjs'

const budget: EntryBudget = { entry: 'main.ts', eagerBytes: 1000, tolerance: 0.1, forbiddenPackages: ['shiki'] }
const report = (eagerBytes: number, packages: string[] = ['vue']): unknown => ({
  entry_weight: {
    entries: [{ path: 'main.ts', eager_bytes: eagerBytes, eager_packages: packages.map((name) => ({ name })) }]
  }
})

describe('entryBudgetProblems', () => {
  it('lässt den Stand und die Toleranz durch', () => {
    expect(entryBudgetProblems(report(1000), budget)).toEqual([])
    expect(entryBudgetProblems(report(1100), budget)).toEqual([])
  })

  it('meldet ein Wachstum über der Toleranz', () => {
    expect(entryBudgetProblems(report(1101), budget)).toHaveLength(1)
  })

  it('meldet ein Paket, das nicht im Start liegen darf', () => {
    expect(entryBudgetProblems(report(900, ['vue', 'shiki']), budget)).toEqual([
      expect.stringContaining('shiki')
    ])
  })

  it('meldet einen Einstieg, den der Bericht nicht kennt', () => {
    expect(entryBudgetProblems({ entry_weight: { entries: [] } }, budget)).toHaveLength(1)
  })
})
