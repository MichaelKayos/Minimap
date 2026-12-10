import { describe, expect, it } from 'vitest'
import {
  fileOf,
  next,
  primaryOf,
  readingOf,
  secondOf,
  splitOf,
  terminalOf,
  viaOf,
  type ViewEvent
} from '../../../../../src/renderer/src/frame/main-view'
import type { Content } from '../../../../../src/renderer/src/sessions/split-view'
import type { View } from '../../../../../src/renderer/src/frame/view-history'

const terminal = (id: string): Content => ({ kind: 'session', id, reading: false })
const reading = (id: string): Content => ({ kind: 'session', id, reading: true })
const file = (path: string): Content => ({ kind: 'file', path })

const grid: View = { kind: 'grid' }
const archive: View = { kind: 'archive' }
const features: View = { kind: 'features' }
const board: View = { kind: 'board', feature: 'f' }
const starting: View = { kind: 'starting' }
const open = (primary: Content, extra: Partial<Extract<View, { kind: 'open' }>> = {}): View => ({
  kind: 'open',
  primary,
  ...extra
})
const split = (primary: Content, content: Content, active: 'primary' | 'secondary' = 'secondary'): View =>
  open(primary, { second: { side: 'right', content, active } })
const viaBoard = { via: { kind: 'board', feature: 'f' } } as const
const viaFeatures = { via: { kind: 'features' } } as const

/** Die Übergänge des Hauptbereichs: Ansicht davor, Ereignis, Ansicht danach. */
const transitions: [string, View, ViewEvent, View][] = [
  // Vollbild öffnen
  ['Session aus dem Raster', grid, { type: 'show', content: terminal('a') }, open(terminal('a'))],
  ['Leseansicht aus dem Archiv', archive, { type: 'show', content: reading('a') }, open(reading('a'))],
  [
    'Datei aus dem Board, das Board bleibt darunter',
    board,
    { type: 'show', content: file('x.md') },
    open(file('x.md'), viaBoard)
  ],
  ['Session aus den Features', features, { type: 'show', content: terminal('a') }, open(terminal('a'), viaFeatures)],
  [
    'andere Session: Die Teilung geht',
    split(terminal('a'), file('x.md')),
    { type: 'show', content: terminal('b') },
    open(terminal('b'))
  ],
  [
    'andere Session in der ersten Hälfte: Die Teilung bleibt',
    split(terminal('a'), file('x.md'), 'primary'),
    { type: 'show', content: reading('b'), keepSplit: true },
    split(reading('b'), file('x.md'), 'primary')
  ],
  [
    'aus dem Start: das Board darunter bleibt',
    { kind: 'starting', ...viaBoard },
    { type: 'show', content: terminal('n') },
    open(terminal('n'), viaBoard)
  ],
  // Vollbild verlassen
  ['zurück ins Raster', open(terminal('a')), { type: 'leave' }, grid],
  [
    'zurück ins Board, auch geteilt',
    open(terminal('a'), { ...viaBoard, second: { side: 'left', content: file('x'), active: 'primary' } }),
    { type: 'leave' },
    board
  ],
  ['zurück in die Features', open(file('x'), viaFeatures), { type: 'leave' }, features],
  ['aus dem Start zurück', { kind: 'starting', ...viaFeatures }, { type: 'leave' }, features],
  ['ohne Vollbild bleibt alles', board, { type: 'leave' }, board],
  // Neue Session
  ['Start aus dem Raster', grid, { type: 'starting' }, starting],
  ['Start aus dem Board', board, { type: 'starting' }, { kind: 'starting', ...viaBoard }],
  [
    'Start aus einer Session über dem Board',
    open(terminal('a'), viaBoard),
    { type: 'starting' },
    { kind: 'starting', ...viaBoard }
  ],
  // Teilen
  [
    'Datei an den Rand',
    open(terminal('a')),
    { type: 'split', side: 'right', content: file('x.md') },
    split(terminal('a'), file('x.md'))
  ],
  [
    'schon geteilt: nichts',
    split(terminal('a'), file('x.md')),
    { type: 'split', side: 'left', content: file('y.md') },
    split(terminal('a'), file('x.md'))
  ],
  ['ohne Vollbild: nichts', grid, { type: 'split', side: 'left', content: file('y.md') }, grid],
  [
    'zweite Hälfte wechselt',
    split(terminal('a'), file('x.md')),
    { type: 'second', content: reading('b') },
    split(terminal('a'), reading('b'))
  ],
  [
    'zweite Hälfte ohne Teilung: nichts',
    open(terminal('a')),
    { type: 'second', content: reading('b') },
    open(terminal('a'))
  ],
  [
    'Klick in die erste Hälfte',
    split(terminal('a'), file('x.md')),
    { type: 'activate', half: 'primary' },
    split(terminal('a'), file('x.md'), 'primary')
  ],
  ['Klick ohne Teilung: nichts', open(terminal('a')), { type: 'activate', half: 'secondary' }, open(terminal('a'))],
  [
    '✕ der zweiten Hälfte',
    split(terminal('a'), file('x.md')),
    { type: 'close', half: 'secondary' },
    open(terminal('a'))
  ],
  [
    '✕ der ersten Hälfte: Die zweite rückt nach, das Board bleibt',
    open(terminal('a'), { ...viaBoard, second: { side: 'right', content: reading('b'), active: 'primary' } }),
    { type: 'close', half: 'primary' },
    open(reading('b'), viaBoard)
  ],
  ['✕ ohne Teilung: nichts', open(terminal('a')), { type: 'close', half: 'primary' }, open(terminal('a'))],
  // Raster, Listen, Features und Board
  ['ins Raster, auch aus dem Vollbild', split(terminal('a'), file('x')), { type: 'grid' }, grid],
  ['ins Archiv', grid, { type: 'list', kind: 'archive' }, archive],
  ['zu den Beendeten', board, { type: 'list', kind: 'ended' }, { kind: 'ended' }],
  ['Features aus dem Raster', grid, { type: 'features' }, features],
  ['Board aus den Features', features, { type: 'board', feature: 'f' }, board],
  ['Board unter dem Vollbild', open(terminal('a')), { type: 'board', feature: 'f' }, open(terminal('a'), viaBoard)],
  ['Board unter dem Start', starting, { type: 'board', feature: 'f' }, { kind: 'starting', ...viaBoard }],
  ['Board schließen', board, { type: 'closeBoard' }, grid],
  ['Features schließen', features, { type: 'closeBoard' }, grid],
  ['Board unter dem Vollbild schließen', open(terminal('a'), viaBoard), { type: 'closeBoard' }, open(terminal('a'))],
  ['Board schließen im Archiv: nichts', archive, { type: 'closeBoard' }, archive],
  // Epics (workflow-board/49): die Seite des Epics und der Rückweg aus dem Board gehören zur Ansicht
  ['Seite eines Epics', features, { type: 'features', epic: 'welt' }, { kind: 'features', epic: 'welt' }],
  ['aus dem Epic nach oben', { kind: 'features', epic: 'welt' }, { type: 'features' }, features],
  [
    'Board aus dem Epic, mit Rückweg',
    { kind: 'features', epic: 'welt' },
    { type: 'board', feature: 'f', epic: 'welt' },
    { kind: 'board', feature: 'f', epic: 'welt' }
  ],
  [
    'Session aus dem Epic: Es bleibt darunter',
    { kind: 'features', epic: 'welt' },
    { type: 'show', content: terminal('a') },
    open(terminal('a'), { via: { kind: 'features', epic: 'welt' } })
  ],
  [
    'zurück ins Board mit Epic',
    open(terminal('a'), { via: { kind: 'board', feature: 'f', epic: 'welt' } }),
    { type: 'leave' },
    { kind: 'board', feature: 'f', epic: 'welt' }
  ],
  ['Epic schließen', { kind: 'features', epic: 'welt' }, { type: 'closeBoard' }, grid]
]

describe('next: die Übergänge des Hauptbereichs (technik/136)', () => {
  it.each(transitions)('%s', (_name, before, event, after) => {
    expect(next(before, event)).toEqual(after)
  })

  it('ein Ereignis, das nicht passt, liefert dieselbe Ansicht', () => {
    const view = split(terminal('a'), file('x.md'))
    expect(next(view, { type: 'split', side: 'left', content: file('y') })).toBe(view)
    expect(next(view, { type: 'activate', half: 'secondary' })).toBe(view)
    expect(next(grid, { type: 'leave' })).toBe(grid)
  })

  it('ändert die Ansicht davor nicht', () => {
    const view = open(terminal('a'), viaBoard)
    const copy = structuredClone(view)
    next(view, { type: 'split', side: 'right', content: file('x') })
    next(view, { type: 'closeBoard' })
    expect(view).toEqual(copy)
  })
})

describe('was eine Ansicht zeigt', () => {
  it('erste und zweite Hälfte', () => {
    const view = split(reading('a'), terminal('b'))
    expect(primaryOf(view)).toEqual(reading('a'))
    expect(secondOf(view)).toEqual({ side: 'right', content: terminal('b'), active: 'secondary' })
    expect(primaryOf(board)).toBeUndefined()
    expect(secondOf(open(file('x')))).toBeUndefined()
  })

  it('Terminal, Leseansicht und Datei einer Hälfte', () => {
    expect(terminalOf(terminal('a'))).toBe('a')
    expect(terminalOf(reading('a'))).toBeUndefined()
    expect(readingOf(reading('a'))).toBe('a')
    expect(readingOf(file('x'))).toBeUndefined()
    expect(fileOf(file('x'))).toBe('x')
    expect(fileOf(undefined)).toBeUndefined()
  })

  it('das Board darunter', () => {
    expect(viaOf(board)).toEqual({ kind: 'board', feature: 'f' })
    expect(viaOf(features)).toEqual({ kind: 'features' })
    expect(viaOf(open(file('x'), viaFeatures))).toEqual({ kind: 'features' })
    expect(viaOf(grid)).toBeUndefined()
    expect(viaOf({ kind: 'board', feature: 'f', epic: 'welt' })).toEqual({ kind: 'board', feature: 'f', epic: 'welt' })
  })

  it('die Teilung zum Zeichnen: Teiler nur geteilt, Schweben nur ungeteilt', () => {
    expect(splitOf(open(file('x')), { divider: 30, hovering: 'left' })).toEqual({ active: 'primary', hovering: 'left' })
    expect(splitOf(split(file('x'), file('y')), { divider: 30, hovering: 'left' })).toEqual({
      active: 'secondary',
      second: { side: 'right', content: file('y') },
      divider: 30
    })
    expect(splitOf(grid, {})).toEqual({ active: 'primary' })
  })
})
