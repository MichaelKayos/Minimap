import { describe, expect, it } from 'vitest'
import {
  activate,
  adoptIds,
  close,
  evenShares,
  findPane,
  followSession,
  insertRoot,
  layoutKey,
  leavingPanes,
  minSize,
  move,
  neighbour,
  paneById,
  paneOfFile,
  paneOfSession,
  panes,
  replace,
  sameShape,
  setPaneLocked,
  setShare,
  setShares,
  single,
  split,
  structureKey,
  withSharesOf,
  type Content,
  type Layout
} from '@src/renderer/src/frame/layout'
import { sid } from '@tests/fakes/session-id'

const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const reading = (id: string): Content => ({ kind: 'session', id: sid(id), reading: true })
const file = (path: string): Content => ({ kind: 'file', path })

const ids = (layout: Layout): string[] => panes(layout).map(({ id }) => id)

/** Vier Felder: links p1 über p3, rechts p2 über p4. */
function grid(): Layout {
  let layout = single('p1', terminal('a'))
  layout = split(layout, 'p1', 'right', 'p2', file('b.md'))
  layout = split(layout, 'p1', 'bottom', 'p3', file('c.md'))
  return split(layout, 'p2', 'bottom', 'p4', reading('d'))
}

describe('single: ein Feld ist das Vollbild', () => {
  it('ist aktiv, auch leer', () => {
    expect(single('p1', terminal('a'))).toEqual({
      root: { kind: 'pane', id: 'p1', content: terminal('a') },
      active: 'p1'
    })
    expect(single('p1')).toEqual({ root: { kind: 'pane', id: 'p1' }, active: 'p1' })
  })
})

describe('split: teilen in vier Richtungen', () => {
  const base = single('p1', terminal('a'))

  it.each([
    ['right', 'row', ['p1', 'p2']],
    ['left', 'row', ['p2', 'p1']],
    ['bottom', 'column', ['p1', 'p2']],
    ['top', 'column', ['p2', 'p1']]
  ] as const)('nach %s: Richtung %s, 50/50, das neue Feld wird aktiv', (edge, direction, order) => {
    const after = split(base, 'p1', edge, 'p2', file('x.md'))
    expect(after.root).toMatchObject({ kind: 'split', direction, shares: [50, 50] })
    expect(ids(after)).toEqual(order)
    expect(after.active).toBe('p2')
    expect(paneById(after, 'p2')?.content).toEqual(file('x.md'))
  })

  it('in derselben Richtung kommt das Feld in die Teilung und teilt sich den Platz des geteilten', () => {
    const two = split(base, 'p1', 'right', 'p2')
    const three = split(two, 'p2', 'right', 'p3')
    expect(three.root).toMatchObject({ kind: 'split', direction: 'row', shares: [50, 25, 25] })
    expect(ids(three)).toEqual(['p1', 'p2', 'p3'])
  })

  it('quer dazu entsteht eine Teilung im Feld', () => {
    const after = split(split(base, 'p1', 'right', 'p2'), 'p2', 'bottom', 'p3')
    expect(after.root).toMatchObject({
      kind: 'split',
      direction: 'row',
      shares: [50, 50],
      children: [{ id: 'p1' }, { kind: 'split', direction: 'column', shares: [50, 50] }]
    })
  })

  it('ein leeres Feld entsteht ohne Inhalt', () => {
    expect(paneById(split(base, 'p1', 'right', 'p2'), 'p2')).toEqual({ kind: 'pane', id: 'p2' })
  })

  it('ein unbekanntes Feld oder eine vergebene ID ändern nichts', () => {
    expect(split(base, 'p9', 'right', 'p2')).toBe(base)
    expect(split(base, 'p1', 'right', 'p1')).toBe(base)
  })

  it('ändert die Anordnung davor nicht', () => {
    const before = grid()
    const copy = structuredClone(before)
    split(before, 'p3', 'right', 'p5')
    close(before, 'p1')
    expect(before).toEqual(copy)
  })
})

describe('close: schließen mit Auflösen von Teilungen', () => {
  it('aus zwei Feldern wird wieder das Vollbild, das übrige wird aktiv', () => {
    const two = split(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md'))
    expect(close(two, 'p2')).toEqual(single('p1', terminal('a')))
    expect(close(two, 'p1')).toEqual(single('p2', file('x.md')))
  })

  it('der Platz geht an den Nachbarn davor, am Anfang an den danach', () => {
    const three = split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'right', 'p3')
    expect(close(three, 'p2')?.root).toMatchObject({ shares: [75, 25] })
    expect(close(three, 'p1')?.root).toMatchObject({ shares: [75, 25] })
  })

  it('eine Teilung mit einem Kind löst sich auf und geht in der Teilung darüber auf', () => {
    const after = close(grid(), 'p3')!
    // Links bleibt p1 allein; die Spalte rechts bleibt geteilt.
    expect(after.root).toMatchObject({
      direction: 'row',
      children: [
        { kind: 'pane', id: 'p1' },
        { kind: 'split', direction: 'column' }
      ]
    })
    const flat = close(split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'bottom', 'p3'), 'p3')!
    expect(flat.root).toMatchObject({ kind: 'split', direction: 'row', shares: [50, 50] })
  })

  it('eine aufgelöste Teilung derselben Richtung geht mit anteiligen Anteilen auf', () => {
    // p1 | (p2 über (p3 | p4)): Schließt p2, rückt p3 | p4 in die Zeile.
    let layout = split(single('p1'), 'p1', 'right', 'p2')
    layout = split(layout, 'p2', 'bottom', 'p3')
    layout = split(layout, 'p3', 'right', 'p4')
    const after = close(layout, 'p2')!
    expect(after.root).toMatchObject({ kind: 'split', direction: 'row', shares: [50, 25, 25] })
    expect(ids(after)).toEqual(['p1', 'p3', 'p4'])
  })

  it('war das Feld aktiv, wird das davor aktiv, sonst bleibt das aktive', () => {
    const layout = activate(grid(), 'p2')
    expect(close(layout, 'p2')?.active).toBe('p3')
    expect(close(layout, 'p4')?.active).toBe('p2')
    expect(close(activate(layout, 'p1'), 'p1')?.active).toBe('p3')
  })

  it('beim letzten Feld bleibt keine Anordnung, ein unbekanntes ändert nichts', () => {
    const one = single('p1')
    expect(close(one, 'p1')).toBeUndefined()
    expect(close(one, 'p9')).toBe(one)
  })
})

describe('replace und activate', () => {
  it('ersetzen ändert nur das eine Feld', () => {
    const after = replace(grid(), 'p3', terminal('z'))
    expect(paneById(after, 'p3')?.content).toEqual(terminal('z'))
    expect(paneById(after, 'p1')?.content).toEqual(terminal('a'))
    expect(paneById(replace(after, 'p3', undefined), 'p3')).toEqual({ kind: 'pane', id: 'p3' })
  })

  it('derselbe Inhalt oder ein unbekanntes Feld liefern dieselbe Anordnung', () => {
    const layout = grid()
    expect(replace(layout, 'p3', file('c.md'))).toBe(layout)
    expect(replace(layout, 'p9', file('c.md'))).toBe(layout)
  })

  it('aktiv setzen, ein unbekanntes Feld oder das schon aktive ändern nichts', () => {
    const layout = grid()
    expect(activate(layout, 'p1').active).toBe('p1')
    expect(activate(layout, 'p4')).toBe(layout)
    expect(activate(layout, 'p9')).toBe(layout)
  })
})

describe('followSession: nach /clear folgt das Feld der neuen ID', () => {
  it('das Feld bleibt mit seiner ID und zeigt die Session unter der neuen ID', () => {
    const layout = grid()
    const after = followSession(layout, sid('a'), sid('a2'))
    expect(paneById(after, 'p1')).toEqual({ kind: 'pane', id: 'p1', content: terminal('a2') })
    expect(ids(after)).toEqual(ids(layout))
    expect(after.active).toBe(layout.active)
  })

  it('eine Leseansicht bleibt Leseansicht', () => {
    expect(paneById(followSession(grid(), sid('d'), sid('d2')), 'p4')?.content).toEqual(reading('d2'))
  })

  it('ohne die Session bleibt alles', () => {
    const layout = grid()
    expect(followSession(layout, sid('x'), sid('y'))).toBe(layout)
  })
})

describe('Feld nach Inhalt', () => {
  it('findet Session und Datei, leere Felder zählen nicht', () => {
    const layout = split(grid(), 'p4', 'right', 'p5')
    expect(paneOfSession(layout, sid('a'))?.id).toBe('p1')
    expect(paneOfSession(layout, sid('d'))?.id).toBe('p4')
    expect(paneOfFile(layout, 'c.md')?.id).toBe('p3')
    expect(paneOfFile(layout, 'a')).toBeUndefined()
    expect(findPane(layout, () => true)?.id).toBe('p1')
    expect(findPane(single('p1'), () => true)).toBeUndefined()
  })
})

describe('neighbour: Nachbar in Richtung', () => {
  it('in einem Raster aus vier Feldern', () => {
    const layout = grid()
    expect(neighbour(layout, 'p1', 'right')).toBe('p2')
    expect(neighbour(layout, 'p1', 'bottom')).toBe('p3')
    expect(neighbour(layout, 'p4', 'left')).toBe('p3')
    expect(neighbour(layout, 'p4', 'top')).toBe('p2')
    expect(neighbour(layout, 'p1', 'left')).toBeUndefined()
    expect(neighbour(layout, 'p1', 'top')).toBeUndefined()
  })

  it('wählt das Feld, das am längsten anliegt', () => {
    // Links p1 über die ganze Höhe, rechts p2 (oben, 70 %) über p3.
    let layout = split(single('p1'), 'p1', 'right', 'p2')
    layout = split(layout, 'p2', 'bottom', 'p3')
    layout = setShare(layout, [1], 0, 70)
    expect(neighbour(layout, 'p1', 'right')).toBe('p2')
    expect(neighbour(layout, 'p3', 'left')).toBe('p1')
  })

  it('ein unbekanntes Feld und das Vollbild haben keinen', () => {
    expect(neighbour(grid(), 'p9', 'left')).toBeUndefined()
    expect(neighbour(single('p1'), 'p1', 'right')).toBeUndefined()
  })
})

describe('setShare: die Grenze des Teilers', () => {
  const two = split(single('p1'), 'p1', 'right', 'p2')
  const sharesOf = (layout: Layout): number[] | undefined =>
    layout.root.kind === 'split' ? layout.root.shares : undefined

  it('setzt den Teiler; ohne Grenze bis an den Rand der beiden Nachbarn', () => {
    expect(sharesOf(setShare(two, [], 0, 30))).toEqual([30, 70])
    expect(sharesOf(setShare(two, [], 0, -5))).toEqual([0, 100])
    expect(sharesOf(setShare(two, [], 0, 120))).toEqual([100, 0])
  })

  it('die Grenze kommt als Parameter herein, auch je Kind', () => {
    expect(sharesOf(setShare(two, [], 0, 10, 30))).toEqual([30, 70])
    const byChild = setShare(two, [], 0, 90, (node) => (node.kind === 'pane' && node.id === 'p2' ? 40 : 0))
    expect(sharesOf(byChild)).toEqual([60, 40])
  })

  it('verschiebt nur die beiden Nachbarn', () => {
    const three = split(two, 'p2', 'right', 'p3')
    expect(sharesOf(setShare(three, [], 1, 60, 15))).toEqual([50, 15, 35])
    expect(sharesOf(setShare(three, [], 1, 70, 15))).toEqual([50, 20, 30])
  })

  it('in einer inneren Teilung über ihren Weg', () => {
    const layout = grid()
    const after = setShare(layout, [0], 0, 40)
    expect(after.root.kind === 'split' && after.root.children[0]).toMatchObject({ shares: [40, 60] })
  })

  it('ohne Teilung, ohne Teiler oder ohne Platz für beide Grenzen bleibt alles', () => {
    const one = single('p1')
    expect(setShare(one, [], 0, 30)).toBe(one)
    expect(setShare(two, [], 1, 30)).toBe(two)
    expect(setShare(two, [], -1, 30)).toBe(two)
    expect(setShare(two, [5], 0, 30)).toBe(two)
    expect(setShare(two, [], 0, 30, 60)).toBe(two)
    expect(setShare(two, [], 0, 50)).toBe(two)
  })
})

describe('der äußere Rand (app-rahmen/38)', () => {
  const sharesOf = (layout: Layout): number[] | undefined =>
    layout.root.kind === 'split' ? layout.root.shares : undefined

  it('links eine Spalte über die ganze Höhe, die Hälfte, und das neue Feld ist aktiv', () => {
    const layout = insertRoot(split(single('p1'), 'p1', 'bottom', 'p2'), 'left', 'p3', file('x'))
    expect(layout.root).toMatchObject({ kind: 'split', direction: 'row', shares: [50, 50] })
    expect(ids(layout)).toEqual(['p3', 'p1', 'p2'])
    expect(layout.active).toBe('p3')
    expect(paneById(layout, 'p3')?.content).toEqual(file('x'))
  })

  it('unten eine Zeile über die ganze Breite', () => {
    const layout = insertRoot(split(single('p1'), 'p1', 'right', 'p2'), 'bottom', 'p3')
    expect(layout.root).toMatchObject({ direction: 'column', shares: [50, 50] })
    expect(ids(layout)).toEqual(['p1', 'p2', 'p3'])
  })

  it('bei schon geteilter Wurzel derselben Richtung ein gleicher Anteil, die anderen anteilig kleiner', () => {
    const layout = insertRoot(split(single('p1'), 'p1', 'right', 'p2'), 'right', 'p3')
    expect(sharesOf(layout)!.map((share) => Math.round(share * 100) / 100)).toEqual([33.33, 33.33, 33.33])
    expect(ids(layout)).toEqual(['p1', 'p2', 'p3'])
    const fourth = insertRoot(layout, 'left', 'p4')
    expect(ids(fourth)).toEqual(['p4', 'p1', 'p2', 'p3'])
    expect(sharesOf(fourth)![0]).toBe(25)
  })

  it('eine schon vergebene ID ändert nichts', () => {
    const layout = single('p1')
    expect(insertRoot(layout, 'right', 'p1')).toBe(layout)
  })
})

describe('Mindestgröße und gezeichnete Anteile (app-rahmen/38)', () => {
  it('nebeneinander addieren sich die Felder, quer dazu zählt das größte', () => {
    expect(minSize(single('p1').root, 'row')).toBe(240)
    expect(minSize(single('p1').root, 'column')).toBe(160)
    const layout = grid()
    expect(minSize(layout.root, 'row')).toBe(480)
    expect(minSize(layout.root, 'column')).toBe(320)
    const three = split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'right', 'p3')
    expect(minSize(three.root, 'row')).toBe(720)
    expect(minSize(three.root, 'column')).toBe(160)
  })

  it('setShares übernimmt die Anteile einer Teilung, nur wenn sie passen', () => {
    const two = split(single('p1'), 'p1', 'right', 'p2')
    expect(setShares(two, [], [24, 76]).root).toMatchObject({ shares: [24, 76] })
    expect(setShares(two, [], [50, 50])).toBe(two)
    expect(setShares(two, [], [10, 20, 70])).toBe(two)
    expect(setShares(two, [3], [24, 76])).toBe(two)
  })
})

describe('Gestalt, Anteile und Schlüssel', () => {
  it('dieselbe Gestalt ohne Rücksicht auf Inhalte und IDs', () => {
    const a = split(single('p1', file('x')), 'p1', 'right', 'p2', file('y'))
    const b = split(single('p7'), 'p7', 'right', 'p8')
    expect(sameShape(a, b)).toBe(true)
    expect(sameShape(a, split(single('p1'), 'p1', 'bottom', 'p2'))).toBe(false)
    expect(sameShape(a, single('p1'))).toBe(false)
  })

  it('übernimmt die Anteile einer Anordnung derselben Gestalt', () => {
    const moved = setShare(grid(), [], 0, 30)
    const kept = withSharesOf(grid(), moved)
    expect(kept.root).toMatchObject({ shares: [30, 70] })
    const other = single('p1')
    expect(withSharesOf(other, moved)).toBe(other)
  })

  it('gleiche Anteile wie bei einer neuen Teilung', () => {
    const three = split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'right', 'p3')
    expect(evenShares(three).root).toMatchObject({ shares: [100 / 3, 100 / 3, 100 / 3] })
    expect(evenShares(setShare(grid(), [], 0, 30)).root).toMatchObject({ shares: [50, 50] })
  })

  it('der Schlüssel kennt Inhalte, Teilungen und das aktive Feld, nicht IDs und Anteile', () => {
    const a = split(single('p1', file('x')), 'p1', 'right', 'p2', file('y'))
    const b = split(single('p4', file('x')), 'p4', 'right', 'p5', file('y'))
    expect(layoutKey(a)).toBe(layoutKey(b))
    expect(layoutKey(a)).toBe(layoutKey(setShare(a, [], 0, 30)))
    expect(layoutKey(a)).not.toBe(layoutKey(activate(a, 'p1')))
    expect(layoutKey(a)).not.toBe(layoutKey(replace(a, 'p2', file('z'))))
  })
})

describe('move: ein Feld verschieben (app-rahmen/40)', () => {
  it('verlässt seinen Platz wie beim Schließen und teilt das Ziel; ID und Inhalt bleiben, es wird aktiv', () => {
    const after = move(grid(), 'p4', 'p1', 'left')
    expect(ids(after)).toEqual(['p4', 'p1', 'p3', 'p2'])
    expect(after.root).toMatchObject({
      direction: 'row',
      children: [
        { direction: 'column', children: [{ direction: 'row', shares: [50, 50] }, { id: 'p3' }] },
        { kind: 'pane', id: 'p2' }
      ]
    })
    expect(paneById(after, 'p4')).toEqual({ kind: 'pane', id: 'p4', content: reading('d') })
    expect(after.active).toBe('p4')
  })

  it('der alte Platz geht an den Nachbarn', () => {
    const three = split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'right', 'p3')
    const after = move(three, 'p2', 'p1', 'top')
    expect(after.root).toMatchObject({
      direction: 'row',
      shares: [75, 25],
      children: [{ direction: 'column' }, { id: 'p3' }]
    })
  })

  it('auch in die Teilung hinein, aus der das Feld kommt', () => {
    const three = split(split(single('p1'), 'p1', 'right', 'p2'), 'p2', 'right', 'p3')
    const after = move(three, 'p1', 'p3', 'right')
    expect(ids(after)).toEqual(['p2', 'p3', 'p1'])
    expect(after.root).toMatchObject({ direction: 'row', shares: [75, 12.5, 12.5] })
    expect(after.active).toBe('p1')
    // Zwischen die Nachbarn und quer dazu.
    expect(ids(move(three, 'p3', 'p1', 'right'))).toEqual(['p1', 'p3', 'p2'])
    const across = move(three, 'p1', 'p2', 'bottom')
    expect(across.root).toMatchObject({
      direction: 'row',
      shares: [75, 25],
      children: [{ direction: 'column', children: [{ id: 'p2' }, { id: 'p1' }] }, { id: 'p3' }]
    })
  })

  it('an den äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite', () => {
    const column = move(grid(), 'p4', 'root', 'right')
    expect(column.root).toMatchObject({
      direction: 'row',
      children: [{ direction: 'column' }, { id: 'p2' }, { id: 'p4' }]
    })
    expect(ids(column)).toEqual(['p1', 'p3', 'p2', 'p4'])
    const row = move(grid(), 'p4', 'root', 'bottom')
    expect(row.root).toMatchObject({
      direction: 'column',
      shares: [50, 50],
      children: [{ direction: 'row' }, { id: 'p4' }]
    })
    expect(row.active).toBe('p4')
    expect(ids(move(grid(), 'p3', 'root', 'left'))).toEqual(['p3', 'p1', 'p2', 'p4'])
  })

  it('ändert nichts: auf sich selbst, unbekannt, das einzige Feld, ein Ziel, an dem es schon liegt', () => {
    const two = split(single('p1', file('a')), 'p1', 'right', 'p2', file('b'))
    expect(move(two, 'p1', 'p1', 'left')).toBe(two)
    expect(move(two, 'p9', 'p1', 'left')).toBe(two)
    expect(move(two, 'p1', 'p9', 'left')).toBe(two)
    expect(move(single('p1'), 'p1', 'root', 'right')).toEqual(single('p1'))
    const one = single('p1')
    expect(move(one, 'p1', 'root', 'right')).toBe(one)
    expect(move(two, 'p1', 'p2', 'left')).toBe(two)
    expect(move(two, 'p2', 'p1', 'right')).toBe(two)
    expect(move(two, 'p2', 'root', 'right')).toBe(two)
    expect(move(two, 'p1', 'root', 'left')).toBe(two)
  })

  it('ein gesperrtes Feld bleibt an seinem Platz, taugt aber weiter als Ziel', () => {
    const locked = setPaneLocked(grid(), 'p1', true)
    expect(move(locked, 'p1', 'p4', 'right')).toBe(locked)
    expect(move(locked, 'p1', 'root', 'bottom')).toBe(locked)
    const beside = move(locked, 'p4', 'p1', 'left')
    expect(ids(beside)).toEqual(['p4', 'p1', 'p3', 'p2'])
    expect(paneById(beside, 'p1')).toMatchObject({ locked: true })
    expect(ids(split(locked, 'p1', 'top', 'p5'))).toEqual(['p5', 'p1', 'p3', 'p2', 'p4'])
  })
})

describe('Anordnungen aus dem Verlauf (app-rahmen/44)', () => {
  const f = (path: string): Content => ({ kind: 'file', path })
  const s = (id: string, reading = false): Content => ({ kind: 'session', id: sid(id), reading })
  const now = split(single('p4', f('a.md')), 'p4', 'right', 'p5', s('x'))
  const entry = split(single('p1', s('x', true)), 'p1', 'bottom', 'p2', f('b.md'))

  it('structureKey: dasselbe Aufgebaute, gleich, welches Feld aktiv ist', () => {
    expect(structureKey(activate(now, 'p4'))).toBe(structureKey(now))
    expect(layoutKey(activate(now, 'p4'))).not.toBe(layoutKey(now))
    expect(structureKey(replace(now, 'p4', f('c.md')))).not.toBe(structureKey(now))
  })

  it('adoptIds: Was schon in einem Feld steht, behält dessen ID, auch als Leseansicht; anderes bekommt eine neue', () => {
    let next = 10
    const adopted = adoptIds(entry, now, () => `p${next++}`)
    expect(panes(adopted).map(({ id, content }) => [id, content])).toEqual([
      ['p5', s('x', true)],
      ['p10', f('b.md')]
    ])
    expect(adopted.active).toBe('p10')
    const none = adoptIds(entry, undefined, () => `p${next++}`)
    expect(panes(none).map(({ id }) => id)).toEqual(['p11', 'p12'])
  })

  it('leavingPanes: die Felder, deren Inhalt nicht mehr vorkommt', () => {
    expect(leavingPanes(now, entry)).toEqual(['p4'])
    expect(leavingPanes(now, now)).toEqual([])
    expect(leavingPanes(undefined, entry)).toEqual([])
    expect(leavingPanes(split(now, 'p5', 'bottom', 'p6'), now)).toEqual(['p6'])
  })
})
