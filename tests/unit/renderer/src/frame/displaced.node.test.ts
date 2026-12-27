import { describe, expect, it } from 'vitest'
import { displacedBetween, displacedFrom, stillDisplaced, withDisplacedBack } from '@src/renderer/src/frame/displaced'
import { replace, single, split, type Content } from '@src/renderer/src/frame/layout'
import type { PaneId } from '@src/shared/pane'

/** Was die Regel „ein Zuhause“ aus einem Feld nahm, ist keine Änderung des Nutzers (app-rahmen/94). */

const p = (n: number) => `p${n}` as PaneId
const f: Content = { kind: 'file', path: 'f.md' }
const s: Content = { kind: 'shell', shell: 's' }
const both = split(single(p(1), f), p(1), 'right', p(2), s)

describe('verdrängte Inhalte', () => {
  it('merkt ein Feld, das blieb und leer wurde, und legt den Inhalt dort wieder hinein', () => {
    const emptied = replace(replace(both, p(1), undefined), p(2), undefined)
    const known = displacedBetween(both, emptied)
    expect(known).toEqual([
      { pane: p(1), content: f },
      { pane: p(2), content: s }
    ])
    expect(withDisplacedBack(emptied, known)).toEqual(both)
  })

  it('vergisst ein Feld, das wieder etwas zeigt oder nicht mehr steht', () => {
    const known = [
      { pane: p(1), content: f },
      { pane: p(3), content: s }
    ]
    const shown = replace(both, p(2), undefined)
    expect(stillDisplaced(shown, known)).toEqual([])
    const empty = replace(shown, p(1), undefined)
    expect(stillDisplaced(empty, known)).toEqual([{ pane: p(1), content: f }])
    const one = known.slice(0, 1)
    expect(stillDisplaced(empty, one)).toBe(one)
  })

  it('folgt einer Anordnung mit neuen IDs nach der Reihenfolge ihrer Felder', () => {
    const kept = replace(both, p(1), undefined)
    const shown = split(single(p(7)), p(7), 'right', p(8), s)
    expect(displacedFrom(both, kept, shown)).toEqual([{ pane: p(7), content: f }])
    expect(displacedFrom(both, kept, single(p(9)))).toEqual([])
  })
})
