import { describe, expect, it } from 'vitest'
import { comparePair, comparisonView, versionRows } from '@src/renderer/src/work-contexts/versions'

const item = (revision: number) => ({ revision, generation: revision, origin: 'user' as const, created: revision })
const revision = (number: number, entries: { id: string; section: string; text: string }[], title = 'Stand') => ({
  ...item(number),
  id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11',
  title,
  entries
})
const a = '00000000-0000-4000-8000-00000000000a'
const b = '00000000-0000-4000-8000-00000000000b'

describe('Versionen eines Arbeitsstands anzeigen (Ticket 56)', () => {
  it('zeigt die Historie neueste zuerst mit Meilenstein und markiert die aktuelle', () => {
    const rows = versionRows([item(1), item(2), item(3)], [{ revision: 2, name: 'Tests grün', created: 9 }])
    expect(rows.map(({ revision, milestone, current }) => [revision, milestone, current])).toEqual([
      [3, undefined, true],
      [2, 'Tests grün', false],
      [1, undefined, false]
    ])
  })

  it('vergleicht eine Zeile mit der aktuellen, die aktuelle mit der vorigen', () => {
    expect(comparePair(2, 4)).toEqual({ from: 2, to: 4 })
    expect(comparePair(4, 4)).toEqual({ from: 3, to: 4 })
    expect(comparePair(1, 1)).toEqual({ from: 1, to: 1 })
  })

  it('gruppiert die Unterschiede nach Abschnitt und zählt den Namen mit', () => {
    const view = comparisonView({
      from: revision(3, [
        { id: a, section: 'notes', text: 'Ziel' },
        { id: b, section: 'tests', text: 'Unit grün' }
      ]),
      to: revision(4, [{ id: a, section: 'notes', text: 'Ziel 4' }], 'Stand V4')
    })
    expect(view.count).toBe(3)
    expect(view.sections.map(({ key, entries }) => [key, entries.map(({ kind }) => kind)])).toEqual([
      ['notes', ['changed']],
      ['tests', ['removed']]
    ])
  })
})
