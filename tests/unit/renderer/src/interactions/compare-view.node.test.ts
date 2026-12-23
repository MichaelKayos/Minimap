// Ticket 36: Was der Vergleich aus zwei Fassungen ableitet: die Zeilen je Seite mit Markierung der Abweichungen, den
// Diff, die Zählung als Wörter, welche Bedienelemente gerade wirken (schmale Breite, eine Seite ausgeblendet) und das
// gleiche Rollen.
import compare from '@fixtures/agent-driven-interactions/quick/compare.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  compareLayout,
  compareSides,
  initialCompare,
  syncedTop,
  type CompareState
} from '@src/renderer/src/interactions/compare-view'
import { composePreviewOf } from '@src/renderer/src/interactions/compose-view'
import { interactions as words } from '@src/shared/i18n/de/interactions'
import { interactions as english } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { composeNodesSchema, leavesOf, type ComposeLeaf } from '@src/shared/interactions/quick/compose-tree'
import { sid } from '@tests/fakes/session-id'

const tree = v.parse(composeNodesSchema, compare.example.content.children)
const leaf = leavesOf(tree)[0] as ComposeLeaf & { kind: 'compare' }
const withTexts = (first: string, second: string) => ({
  ...leaf,
  versions: [
    { ...leaf.versions[0]!, text: first },
    { ...leaf.versions[1]!, text: second }
  ]
})

describe('Zeilen und Diff zweier Fassungen', () => {
  it('markiert nur die abweichenden Zeilen, links aus der ersten, rechts aus der zweiten Fassung', () => {
    const sides = compareSides(leaf)
    expect(sides.first.filter((line) => line.changed).map((line) => line.text)).toEqual([
      'Menü links, immer sichtbar',
      'Inhalt rechts daneben'
    ])
    expect(sides.second.filter((line) => line.changed).map((line) => line.text)).toEqual([
      'Menü oben, in einer Zeile',
      'Inhalt darunter in voller Breite'
    ])
    expect(sides.first.map((line) => line.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(sides).toMatchObject({ removed: 2, added: 2 })
    expect(sides.diff.hunks[0]?.lines.filter((line) => line.kind !== 'context')).toHaveLength(4)
  })

  it('zeigt gleiche Fassungen ohne Markierung und ohne Diff', () => {
    const sides = compareSides(withTexts('a\nb\n', 'a\nb'))
    expect(sides.first.map((line) => [line.text, line.changed])).toEqual([
      ['a', false],
      ['b', false]
    ])
    expect(sides).toMatchObject({ removed: 0, added: 0, diff: { hunks: [] } })
  })

  it('zählt Abweichungen als Wörter in beiden Sprachen', () => {
    expect(words.compare.counts(0, 0)).toBe('Keine Unterschiede')
    expect(words.compare.counts(2, 1)).toBe('2 entfernt, 1 hinzugefügt')
    expect(english.compare.counts(2, 1)).toBe('2 removed, 1 added')
  })
})

describe('Welche Bedienelemente wirken', () => {
  const state = (patch: Partial<CompareState> = {}): CompareState => ({ ...initialCompare(), ...patch })

  it('zeigt breit beide Seiten nebeneinander mit Ausrichtung, Aufteilung und gleichem Rollen', () => {
    expect(compareLayout(state(), false)).toEqual({
      orientation: 'columns',
      panes: ['first', 'second'],
      diff: false,
      controls: { orientation: true, ratio: true, sync: true }
    })
  })

  it('stellt schmal untereinander und bietet weder Ausrichtung noch Aufteilung an', () => {
    expect(compareLayout(state(), true)).toMatchObject({
      orientation: 'rows',
      controls: { orientation: false, ratio: false, sync: true }
    })
  })

  it('bietet untereinander keine Aufteilung an', () => {
    expect(compareLayout(state({ orientation: 'rows' }), false).controls).toEqual({
      orientation: true,
      ratio: false,
      sync: true
    })
  })

  it.each([
    ['first', ['first']],
    ['second', ['second']],
    ['diff', []]
  ] as const)('zeigt in der Ansicht %s nur, was sichtbar ist, ohne wirkungslose Schalter', (view, panes) => {
    const layout = compareLayout(state({ view }), false)
    expect(layout.panes).toEqual(panes)
    expect(layout.diff).toBe(view === 'diff')
    expect(layout.controls).toEqual({ orientation: false, ratio: false, sync: false })
  })
})

describe('Gleich rollen', () => {
  it('überträgt den Anteil der Rollstrecke auf die andere Seite', () => {
    const source = { scrollTop: 150, scrollHeight: 400, clientHeight: 100 }
    expect(syncedTop(source, { scrollHeight: 700, clientHeight: 100 })).toBe(300)
  })

  it('bleibt oben, wenn eine Seite nicht rollt', () => {
    expect(
      syncedTop({ scrollTop: 0, scrollHeight: 100, clientHeight: 100 }, { scrollHeight: 500, clientHeight: 100 })
    ).toBe(0)
    expect(
      syncedTop({ scrollTop: 50, scrollHeight: 300, clientHeight: 100 }, { scrollHeight: 80, clientHeight: 100 })
    ).toBe(0)
  })
})

describe('Vorschau des Entwurfs', () => {
  it('nennt die gewählte Fassung beim Namen', () => {
    const item: FrameItem = {
      interactionId: 'i1',
      version: 1,
      sessionId: sid('s1'),
      state: 'pending',
      block: 'compose',
      question: { id: 'values', options: [] },
      compose: tree,
      values: { navigation: 'topbar' }
    }
    expect(composePreviewOf(item, words)).toBe('Navigation der Projektansicht: Kopfleiste')
  })
})
