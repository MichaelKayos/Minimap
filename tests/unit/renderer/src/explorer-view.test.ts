import { describe, expect, it } from 'vitest'
import {
  anchorWhenExtending,
  clickOutcome,
  cursorRowIndex,
  deleteTargets,
  DRAG_HINT_KEY,
  dragHintDue,
  firstRendered,
  inTreeOrder,
  isHighlighted,
  isHiddenPath,
  menuTargets,
  rememberDragHint,
  renderedCount,
  revealScrollTop,
  ROW_HEIGHT,
  rowTitle,
  SPARE_ROWS,
  stillShown,
  type PathRow,
  type RowTitleTexts,
  type SelectionState
} from '../../../../src/renderer/src/explorer-view'

const texts: RowTitleTexts = {
  hidden: 'Versteckt',
  link: 'Verweis',
  linkOutside: 'Verweis nach außen',
  linkBroken: 'Verweis ohne Ziel',
  noMention: 'Nicht erwähnbar'
}

const paths = ['a', 'b', 'c', 'd', 'e']
const state = (fields: Partial<SelectionState> = {}): SelectionState => ({
  selection: [],
  anchor: undefined,
  cursor: undefined,
  active: undefined,
  ...fields
})

describe('Fenster der gezeichneten Zeilen', () => {
  it('beginnt oben bei 0 und hält die Reserve darüber', () => {
    expect(firstRendered(0, 280, 1000)).toBe(0)
    expect(firstRendered(ROW_HEIGHT * 50, 280, 1000)).toBe(50 - SPARE_ROWS)
  })

  it('rutscht nach dem Zuklappen hinter das Ende nicht hinaus', () => {
    // 20 Zeilen, 10 sichtbar: die letzte Seite beginnt bei 10, minus Reserve.
    expect(firstRendered(ROW_HEIGHT * 500, 280, 20)).toBe(0)
    expect(firstRendered(ROW_HEIGHT * 500, 280, 100)).toBe(90 - SPARE_ROWS)
    expect(firstRendered(5000, 280, 0)).toBe(0)
  })

  it('zeichnet das Sichtbare und die Reserve auf beiden Seiten', () => {
    expect(renderedCount(0)).toBe(2 * SPARE_ROWS)
    expect(renderedCount(ROW_HEIGHT * 10 + 1)).toBe(11 + 2 * SPARE_ROWS)
  })
})

describe('Cursor im Blick', () => {
  const rows: PathRow[] = [
    { kind: 'note' },
    { kind: 'file', path: 'a' },
    { kind: 'file', path: 'b' },
    { kind: 'file', path: 'c' }
  ]

  it('steht auf dem Eintrag mit dem Pfad, wenn er im Blick ist', () => {
    expect(cursorRowIndex(rows, 0, 0, ROW_HEIGHT * 4, 'c')).toBe(3)
  })

  it('fällt auf die erste Zeile im Blick zurück, die kein Hinweis ist', () => {
    expect(cursorRowIndex(rows, 0, 0, ROW_HEIGHT * 4, 'nirgends')).toBe(1)
    expect(cursorRowIndex(rows, 0, 0, ROW_HEIGHT * 4, undefined)).toBe(1)
  })

  it('zählt vom ersten gezeichneten Eintrag an', () => {
    expect(cursorRowIndex(rows, 7, ROW_HEIGHT * 8, ROW_HEIGHT * 2, 'b')).toBe(9)
  })

  it('findet nichts, wenn im Blick nur Hinweise stehen', () => {
    expect(cursorRowIndex(rows, 0, 0, ROW_HEIGHT, 'a')).toBeUndefined()
    expect(cursorRowIndex([], 0, 0, ROW_HEIGHT, 'a')).toBeUndefined()
  })
})

describe('Zur Zeile scrollen', () => {
  it('lässt eine Zeile im Blick stehen', () => {
    expect(revealScrollTop(3, 0, ROW_HEIGHT * 10)).toBeUndefined()
  })

  it('legt eine Zeile unter dem Blick in die Mitte', () => {
    expect(revealScrollTop(30, 0, ROW_HEIGHT * 10)).toBe(30 * ROW_HEIGHT - (ROW_HEIGHT * 9) / 2)
  })

  it('holt eine Zeile über dem Blick herunter', () => {
    expect(revealScrollTop(1, ROW_HEIGHT * 20, ROW_HEIGHT * 10)).toBe(ROW_HEIGHT - (ROW_HEIGHT * 9) / 2)
  })

  it('zählt eine Zeile, die den unteren Rand berührt, noch als sichtbar', () => {
    expect(revealScrollTop(9, 0, ROW_HEIGHT * 10)).toBeUndefined()
    expect(revealScrollTop(10, 0, ROW_HEIGHT * 10)).toBeDefined()
  })
})

describe('Tooltip einer Zeile', () => {
  it('nennt bei einer gewöhnlichen Datei nur den Pfad', () => {
    expect(rowTitle({ path: 'README.md' }, texts)).toBe('README.md')
  })

  it('erkennt versteckte Einträge am Punkt im Namen oder in einem Ordner darüber', () => {
    expect(isHiddenPath('.git')).toBe(true)
    expect(isHiddenPath('.git/HEAD')).toBe(true)
    expect(isHiddenPath('src/.cache/x')).toBe(true)
    expect(isHiddenPath('src/a.b')).toBe(false)
    expect(isHiddenPath('README.md')).toBe(false)
    expect(rowTitle({ path: '.git/HEAD' }, texts)).toBe('.git/HEAD\nVersteckt')
  })

  it('nennt Verweise nach ihrer Art', () => {
    expect(rowTitle({ path: 'a', link: 'inside' }, texts)).toBe('a\nVerweis')
    expect(rowTitle({ path: 'a', link: 'outside' }, texts)).toBe('a\nVerweis nach außen')
    expect(rowTitle({ path: 'a', link: 'broken' }, texts)).toBe('a\nVerweis ohne Ziel')
  })

  it('sagt, wenn sich der Name nicht ans Terminal geben lässt, zuletzt', () => {
    expect(rowTitle({ path: '.a\nb', link: 'inside' }, texts)).toBe('.a\nb\nVersteckt\nVerweis\nNicht erwähnbar')
  })
})

describe('Klicks im Baum', () => {
  it('öffnet ohne Taste und hebt die Auswahl auf', () => {
    expect(clickOutcome(state({ selection: ['a'] }), paths, 'c', { toggle: false, shift: false }))
      .toEqual({ kind: 'open', anchor: 'c' })
  })

  it('wählt mit Umschalt von der Datei in der Vorschau bis zum Klick', () => {
    expect(clickOutcome(state({ active: 'b' }), paths, 'd', { toggle: false, shift: true }))
      .toEqual({ kind: 'select', selection: ['b', 'c', 'd'], anchor: 'b' })
  })

  it('nimmt den Anker vor dem Cursor und den Cursor vor der Vorschau', () => {
    const keys = { toggle: false, shift: true }
    expect(clickOutcome(state({ anchor: 'a', cursor: 'b', active: 'c' }), paths, 'c', keys).anchor).toBe('a')
    expect(clickOutcome(state({ cursor: 'b', active: 'c' }), paths, 'd', keys).anchor).toBe('b')
    expect(clickOutcome(state(), paths, 'd', keys)).toEqual({ kind: 'select', selection: ['d'], anchor: 'd' })
  })

  it('wählt auch nach oben einen Bereich in Baumreihenfolge', () => {
    expect(clickOutcome(state({ anchor: 'd' }), paths, 'b', { toggle: false, shift: true }))
      .toEqual({ kind: 'select', selection: ['b', 'c', 'd'], anchor: 'd' })
  })

  it('schaltet mit Strg einzelne Einträge um', () => {
    const toggle = { toggle: true, shift: false }
    expect(clickOutcome(state({ selection: ['a', 'c'] }), paths, 'e', toggle))
      .toEqual({ kind: 'select', selection: ['a', 'c', 'e'], anchor: 'e' })
    expect(clickOutcome(state({ selection: ['a', 'c'] }), paths, 'c', toggle))
      .toEqual({ kind: 'select', selection: ['a'], anchor: 'c' })
  })

  it('nimmt bei der ersten Wahl den Eintrag mit dem Cursor mit', () => {
    expect(clickOutcome(state({ cursor: 'b' }), paths, 'd', { toggle: true, shift: false }))
      .toEqual({ kind: 'select', selection: ['b', 'd'], anchor: 'd' })
    // Ein Klick auf den Eintrag mit dem Cursor wählt ihn ab und lässt nichts übrig.
    expect(clickOutcome(state({ cursor: 'b' }), paths, 'b', { toggle: true, shift: false }))
      .toEqual({ kind: 'select', selection: [], anchor: 'b' })
  })

  it('wählt ohne Cursor nur den Eintrag selbst', () => {
    expect(clickOutcome(state(), paths, 'd', { toggle: true, shift: false }))
      .toEqual({ kind: 'select', selection: ['d'], anchor: 'd' })
  })

  it('verändert den Zustand, aus dem es rechnet, nicht', () => {
    const selection = ['a']
    clickOutcome(state({ selection }), paths, 'b', { toggle: true, shift: false })
    expect(selection).toEqual(['a'])
  })
})

describe('Auswahl in Baumreihenfolge', () => {
  it('ordnet nach dem Baum, nicht nach der Reihenfolge der Wahl', () => {
    expect(inTreeOrder(paths, new Set(['d', 'a', 'x']))).toEqual(['a', 'd'])
  })

  it('löscht mit Auswahl die ganze Auswahl, sonst den Eintrag unter dem Cursor', () => {
    expect(deleteTargets(['d', 'a'], ['a', 'd'], 'c')).toEqual(['a', 'd'])
    expect(deleteTargets([], [], 'c')).toEqual(['c'])
  })

  it('zeigt das Menü für die Auswahl, wenn der Eintrag dazugehört', () => {
    expect(menuTargets(new Set(['a', 'd']), ['a', 'd'], 'd')).toEqual(['a', 'd'])
    expect(menuTargets(new Set(['a', 'd']), ['a', 'd'], 'c')).toEqual(['c'])
    expect(menuTargets(new Set(), [], 'c')).toEqual(['c'])
  })

  it('hebt mit Auswahl nur sie hervor, sonst die Datei in der Vorschau', () => {
    expect(isHighlighted(new Set(['a']), 'b', 'a')).toBe(true)
    expect(isHighlighted(new Set(['a']), 'b', 'b')).toBe(false)
    expect(isHighlighted(new Set(), 'b', 'b')).toBe(true)
    expect(isHighlighted(new Set(), undefined, 'b')).toBe(false)
  })

  it('verliert, was nicht mehr im Baum steht, und gibt sonst dieselbe Liste zurück', () => {
    const selection = ['a', 'b']
    expect(stillShown(selection, new Set(['a', 'b', 'c']))).toBe(selection)
    expect(stillShown(selection, new Set(['b']))).toEqual(['b'])
    expect(stillShown(selection, new Set())).toEqual([])
  })

  it('erweitert von dem Anker aus, den es schon gibt', () => {
    expect(anchorWhenExtending(['a'], 'a', 'c')).toBe('a')
    expect(anchorWhenExtending(['a'], undefined, 'c')).toBe('c')
    // Ohne Auswahl beginnt sie unter dem Cursor, auch mit altem Anker.
    expect(anchorWhenExtending([], 'a', 'c')).toBe('c')
  })
})

describe('Hinweis aufs Ziehen (dateien/23)', () => {
  const storage = (value: string | null) => ({ getItem: () => value })

  it('steht, bis das erste Mal gezogen wurde', () => {
    expect(dragHintDue(storage(null))).toBe(true)
    expect(dragHintDue(storage('1'))).toBe(false)
  })

  it('steht auch, wenn der Speicher fehlt oder nicht lesbar ist', () => {
    expect(dragHintDue(undefined)).toBe(true)
    expect(dragHintDue({ getItem: () => { throw new Error('gesperrt') } })).toBe(true)
  })

  it('merkt sich das Gesehene unter dem Schlüssel und übersteht einen gesperrten Speicher', () => {
    const written: [string, string][] = []
    rememberDragHint({ setItem: (key, value) => void written.push([key, value]) })
    expect(written).toEqual([[DRAG_HINT_KEY, '1']])
    expect(() => rememberDragHint({ setItem: () => { throw new Error('voll') } })).not.toThrow()
    expect(() => rememberDragHint(undefined)).not.toThrow()
  })
})
