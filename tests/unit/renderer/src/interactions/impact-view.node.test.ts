// Ticket 58: Was der Rahmen an den Änderungsfolgen ableitet: Statuswörter mit Distanz, der Entwurf beim Wechsel des
// Ausgangspunkts, die Vorschau aus derselben Antwort wie der Host und die Zeichnung im Layout aus 50.
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import { describe, expect, it } from 'vitest'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import {
  impactLayoutOf,
  impactLeafOf,
  impactPreviewOf,
  impactRows,
  withRoot,
  withTests
} from '@src/renderer/src/interactions/impact-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const words = de
const tree = () => quickFrameOf(impact.example.content)!.compose!
const leaf = () => impactLeafOf(tree())!
const item = (values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(impact.example.content)!
  return {
    interactionId: 'i58',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'impact',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}

describe('impactRows', () => {
  it('nennt vom Parser aus Ausgangspunkt, direkt und indirekt mit kürzester Distanz als Wort', () => {
    expect(impactRows(leaf(), 'parser', words.impact).map((row) => [row.id, row.status])).toEqual([
      ['parser', 'Ausgangspunkt'],
      ['preview', 'Möglicherweise betroffen · direkt'],
      ['worker', 'Möglicherweise betroffen · direkt'],
      ['report', 'Möglicherweise betroffen · indirekt, 2 Schritte'],
      ['dashboard', 'Möglicherweise betroffen · indirekt, 2 Schritte']
    ])
  })

  it('nennt vom Dashboard aus alle anderen nicht erreichbar, nie fehlerhaft', () => {
    const rows = impactRows(leaf(), 'dashboard', words.impact)
    expect(rows.filter((row) => row.reached).map((row) => row.id)).toEqual(['dashboard'])
    expect(rows.find((row) => row.id === 'parser')?.status).toBe('Nicht erreichbar')
    for (const row of [...rows, ...impactRows(leaf(), 'parser', en.impact)])
      expect(row.status).not.toMatch(/fehler|fail|error|bestätigt|confirmed/i)
  })

  it('ohne Ausgangspunkt ist nichts erreicht', () => {
    expect(impactRows(leaf(), undefined, words.impact).some((row) => row.reached)).toBe(false)
  })
})

describe('Entwurf beim Wechsel', () => {
  it('entfernt beim Wechsel vom Parser zum Dashboard nicht erreichbare Bereiche in einem Schritt', () => {
    const before = withTests('parser', ['preview', 'report', 'dashboard'])
    expect(withRoot(leaf(), before, 'dashboard')).toEqual({ rootId: 'dashboard', testIds: ['dashboard'] })
    expect(withRoot(leaf(), { rootId: 'dashboard', testIds: ['dashboard'] }, 'parser')).toEqual({
      rootId: 'parser',
      testIds: ['dashboard']
    })
    expect(withRoot(leaf(), undefined, 'worker')).toEqual({ rootId: 'worker', testIds: [] })
  })
})

describe('impactPreviewOf', () => {
  it('zeigt Ausgangspunkt und die Prüfbereiche der Antwort; nicht erreichbare fehlen auch in der Vorschau', () => {
    const chosen = withTests('parser', ['preview', 'report', 'dashboard'])
    expect(impactPreviewOf(item(chosen), words)).toBe(
      'Änderung an: CSV-Parser · Prüfbereiche: Importvorschau, Wochenbericht, Dashboard'
    )
    const stale = { rootId: 'dashboard', testIds: ['preview', 'report'] }
    expect(impactPreviewOf(item(stale), words)).toBe('Änderung an: Dashboard · Prüfbereiche: Nicht gesetzt')
    expect(impactPreviewOf(item(), words)).toBeUndefined()
  })

  it('zeigt im Rahmen dieselbe Antwort wie die technischen Daten und sperrt den Versand ohne gültige Auswahl', () => {
    const chosen = withTests('parser', ['dashboard', 'preview', 'report'])
    expect(previewOf(item(chosen), words)).toMatchObject({ test: 'draft' })
    expect(JSON.parse(technicalOf(item(chosen))!)).toEqual({ kind: 'answer', version: 1, payload: impact.answer })
    expect(hasDraft(item(chosen))).toBe(true)
    expect(hasDraft(item({ rootId: 'dashboard', testIds: ['preview'] }))).toBe(false)
    expect(technicalOf(item({ rootId: 'dashboard', testIds: ['preview'] }))).toBeUndefined()
  })
})

describe('impactLayoutOf', () => {
  it('legt jedes Element und jede Nutzung im festen Layout aus 50 aus', () => {
    const layout = impactLayoutOf(leaf())
    expect(layout.boxes.map((box) => box.id).sort()).toEqual(['dashboard', 'parser', 'preview', 'report', 'worker'])
    expect(layout.edges.map((edge) => [edge.from, edge.to])).toEqual([
      ['preview', 'parser'],
      ['worker', 'parser'],
      ['report', 'worker'],
      ['dashboard', 'report'],
      ['dashboard', 'preview']
    ])
    const x = (id: string) => layout.boxes.find((box) => box.id === id)!.x
    expect(x('dashboard')).toBeLessThan(x('report'))
    expect(x('report')).toBeLessThan(x('parser'))
  })

  it('endet bei Kreisen', () => {
    const cycle = impactLeafOf(quickFrameOf(impact.cycle)!.compose!)!
    expect(impactLayoutOf(cycle).boxes).toHaveLength(3)
  })
})
