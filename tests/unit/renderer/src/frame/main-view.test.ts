import { describe, expect, it } from 'vitest'
import {
  activePaneOf,
  fileOf,
  layoutOf,
  next,
  readingOf,
  terminalOf,
  ticketCopyOf,
  viaOf,
  type ViewEvent
} from '@src/renderer/src/frame/main-view'
import { insertRoot, panes, single, split as splitLayout, type Content } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const reading = (id: string): Content => ({ kind: 'session', id: sid(id), reading: true })
const file = (path: string): Content => ({ kind: 'file', path })
const copy = (path: string): Content => ({ kind: 'ticketCopy', path, worktree: '/repo.worktrees/alpha' })

const grid: View = { kind: 'grid' }
const archive: View = { kind: 'archive' }
const features: View = { kind: 'features' }
const board: View = { kind: 'board', feature: 'f' }
const starting: View = { kind: 'starting' }
type OpenView = Extract<View, { kind: 'open' }>
type Beside = NonNullable<Parameters<typeof openView>[1]>
/** Das Vollbild im Feld `p1`, mit `second` ein Feld `p2` daneben. */
const open = (base: Content, extra: { via?: OpenView['via']; second?: Beside } = {}): View =>
  openView(base, extra.second, extra.via)
const split = (base: Content, content: Content, active: 'base' | 'beside' = 'beside'): View =>
  open(base, { second: { side: 'right', content, active } })
/** Die ID, die `next` einem neuen Feld gibt: ohne Anordnung `p1`, sonst die nach der Zahl der Felder. */
const fresh = (view: View): string => (view.kind === 'open' ? `p${panes(view.layout).length + 1}` : 'p1')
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
    'andere Session: Die Teilung geht, das aktive Feld bleibt mit seiner ID',
    split(terminal('a'), file('x.md')),
    { type: 'show', content: terminal('b') },
    { kind: 'open', layout: single('p2', terminal('b')) }
  ],
  [
    'aus dem Start: das Board darunter bleibt',
    { kind: 'starting', ...viaBoard },
    { type: 'show', content: terminal('n') },
    open(terminal('n'), viaBoard)
  ],
  // Jede Session und Datei nur in einem Feld (app-rahmen/39)
  [
    'Datei, die schon im anderen Feld steht: Es wird aktiv, nichts wird ersetzt',
    split(terminal('a'), file('x.md'), 'base'),
    { type: 'open', content: file('x.md'), edge: 'right' },
    split(terminal('a'), file('x.md'))
  ],
  [
    'Session, die schon im anderen Feld steht: Es wird aktiv',
    split(terminal('a'), terminal('b')),
    { type: 'open', content: terminal('a'), edge: 'right' },
    split(terminal('a'), terminal('b'), 'base')
  ],
  [
    'Session im Feld als Leseansicht, jetzt als Terminal: Das Feld wechselt und wird aktiv',
    split(reading('a'), file('x.md'), 'beside'),
    { type: 'open', content: terminal('a'), edge: 'right' },
    split(terminal('a'), file('x.md'), 'base')
  ],
  // Die Worktree-Kopie eines Tickets (worktree-management/23) ist nicht die Datei im Hauptordner.
  [
    'Worktree-Kopie, die schon im anderen Feld steht: Es wird aktiv',
    split(terminal('a'), copy('x.md'), 'base'),
    { type: 'open', content: copy('x.md'), edge: 'right' },
    split(terminal('a'), copy('x.md'))
  ],
  [
    'Worktree-Kopie neben derselben Datei im Hauptordner: ein eigenes Feld',
    split(terminal('a'), file('x.md'), 'base'),
    { type: 'split', edge: 'bottom', pane: 'p1', content: copy('x.md') },
    {
      kind: 'open',
      layout: {
        root: {
          kind: 'split',
          direction: 'row',
          children: [
            {
              kind: 'split',
              direction: 'column',
              children: [
                { kind: 'pane', id: 'p1', content: terminal('a') },
                { kind: 'pane', id: 'p3', content: copy('x.md') }
              ],
              shares: [50, 50]
            },
            { kind: 'pane', id: 'p2', content: file('x.md') }
          ],
          shares: [50, 50]
        },
        active: 'p3'
      }
    }
  ],
  [
    'dieselbe Datei im aktiven Feld: nichts',
    split(terminal('a'), file('x.md')),
    { type: 'open', content: file('x.md'), edge: 'bottom' },
    split(terminal('a'), file('x.md'))
  ],
  [
    'Datei an den Rand, die schon im Feld steht: Es wird aktiv, kein zweites Feld',
    split(file('x.md'), terminal('a'), 'beside'),
    { type: 'split', edge: 'right', content: file('x.md') },
    split(file('x.md'), terminal('a'), 'base')
  ],
  [
    'Session an den Rand eines Feldes, die schon steht: Es wird aktiv',
    split(terminal('a'), file('x.md')),
    { type: 'split', edge: 'bottom', pane: 'p2', content: terminal('a') },
    split(terminal('a'), file('x.md'), 'base')
  ],
  [
    'Datei an den äußeren Rand, die schon im Feld steht: Es wird aktiv',
    split(file('x.md'), terminal('a'), 'beside'),
    { type: 'splitRoot', edge: 'bottom', content: file('x.md') },
    split(file('x.md'), terminal('a'), 'base')
  ],
  [
    'leeres Feld am äußeren Rand, für einen Start (terminal/56): neu und aktiv',
    split(terminal('a'), file('x.md')),
    { type: 'splitRoot', edge: 'top' },
    {
      kind: 'open',
      layout: {
        root: {
          kind: 'split',
          direction: 'column',
          children: [{ kind: 'pane', id: 'p3' }, layoutOf(split(terminal('a'), file('x.md')))!.root],
          shares: [50, 50]
        },
        active: 'p3'
      }
    }
  ],
  // Öffnen: neues Feld statt Ersetzen (terminal/35, Entscheidung 22)
  [
    'öffnen ohne Anordnung: Vollbild, das Board bleibt darunter',
    board,
    { type: 'open', content: file('x.md'), edge: 'right' },
    open(file('x.md'), viaBoard)
  ],
  [
    'öffnen aus dem Start: Vollbild',
    starting,
    { type: 'open', content: terminal('n'), edge: 'right' },
    open(terminal('n'))
  ],
  [
    'öffnen, was schon im anderen Feld steht: Es wird aktiv',
    split(terminal('a'), file('x.md'), 'base'),
    { type: 'open', content: file('x.md'), edge: 'right' },
    split(terminal('a'), file('x.md'))
  ],
  [
    'öffnen als Leseansicht, was als Terminal im Feld steht: Das Feld wechselt und wird aktiv',
    split(terminal('a'), file('x.md')),
    { type: 'open', content: reading('a'), edge: 'right' },
    split(reading('a'), file('x.md'), 'base')
  ],
  [
    'öffnen ins leere aktive Feld: Es wird gefüllt',
    { kind: 'open', layout: splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2') },
    { type: 'open', content: file('x.md'), edge: 'right' },
    split(terminal('a'), file('x.md'))
  ],
  [
    'öffnen im Vollbild: ein neues Feld rechts, das aktiv wird',
    open(terminal('a')),
    { type: 'open', content: terminal('b'), edge: 'right' },
    split(terminal('a'), terminal('b'))
  ],
  [
    'öffnen geteilt: rechts neben dem aktiven Feld, das bisherige bleibt',
    split(terminal('a'), file('x.md'), 'base'),
    { type: 'open', content: reading('b'), edge: 'right' },
    {
      kind: 'open',
      layout: splitLayout(
        splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md')),
        'p1',
        'right',
        'p3',
        reading('b')
      )
    }
  ],
  [
    'öffnen ohne Platz rechts: darunter',
    split(terminal('a'), file('x.md')),
    { type: 'open', content: file('y.md'), edge: 'bottom' },
    {
      kind: 'open',
      layout: splitLayout(
        splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md')),
        'p2',
        'bottom',
        'p3',
        file('y.md')
      )
    }
  ],
  // Vollbild verlassen
  ['zurück ins Raster', open(terminal('a')), { type: 'leave' }, grid],
  [
    'zurück ins Board, auch geteilt',
    open(terminal('a'), { ...viaBoard, second: { side: 'left', content: file('x'), active: 'base' } }),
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
    { type: 'split', edge: 'right', content: file('x.md') },
    split(terminal('a'), file('x.md'))
  ],
  [
    'schon geteilt: Das aktive Feld teilt sich weiter (app-rahmen/38)',
    split(terminal('a'), file('x.md')),
    { type: 'split', edge: 'bottom', content: file('y.md') },
    {
      kind: 'open',
      layout: splitLayout(
        splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md')),
        'p2',
        'bottom',
        'p3',
        file('y.md')
      )
    }
  ],
  [
    'ein bestimmtes Feld teilen, leer',
    split(terminal('a'), file('x.md')),
    { type: 'split', edge: 'top', pane: 'p1' },
    {
      kind: 'open',
      layout: splitLayout(
        splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md')),
        'p1',
        'top',
        'p3'
      )
    }
  ],
  ['ohne Vollbild: nichts', grid, { type: 'split', edge: 'left', content: file('y.md') }, grid],
  [
    'äußerer Rand: eine Zeile über die ganze Breite',
    split(terminal('a'), file('x.md')),
    { type: 'splitRoot', edge: 'bottom', content: file('y.md') },
    {
      kind: 'open',
      layout: insertRoot(
        splitLayout(single('p1', terminal('a')), 'p1', 'right', 'p2', file('x.md')),
        'bottom',
        'p3',
        file('y.md')
      )
    }
  ],
  ['äußerer Rand ohne Vollbild: nichts', board, { type: 'splitRoot', edge: 'left', content: file('y.md') }, board],
  [
    'zweite Hälfte wechselt',
    split(terminal('a'), file('x.md')),
    { type: 'replace', pane: 'p2', content: reading('b') },
    split(terminal('a'), reading('b'))
  ],
  [
    'ein unbekanntes Feld: nichts',
    open(terminal('a')),
    { type: 'replace', pane: 'p2', content: reading('b') },
    open(terminal('a'))
  ],
  ['ohne Anordnung: nichts', grid, { type: 'replace', pane: 'p1', content: reading('b') }, grid],
  [
    'Klick in die erste Hälfte',
    split(terminal('a'), file('x.md')),
    { type: 'activate', pane: 'p1' },
    split(terminal('a'), file('x.md'), 'base')
  ],
  ['Klick ohne Teilung: nichts', open(terminal('a')), { type: 'activate', pane: 'p2' }, open(terminal('a'))],
  ['✕ der zweiten Hälfte', split(terminal('a'), file('x.md')), { type: 'close', pane: 'p2' }, open(terminal('a'))],
  [
    '✕ des älteren Feldes: Das andere bleibt mit seiner ID, das Board bleibt',
    open(terminal('a'), { ...viaBoard, second: { side: 'right', content: reading('b'), active: 'base' } }),
    { type: 'close', pane: 'p1' },
    { kind: 'open', layout: single('p2', reading('b')), ...viaBoard }
  ],
  ['✕ ohne Teilung: nichts', open(terminal('a')), { type: 'close', pane: 'p1' }, open(terminal('a'))],
  // /clear: Das Feld folgt der neuen ID
  [
    'Session im Vollbild bekommt eine neue ID',
    open(terminal('a'), viaBoard),
    { type: 'follow', from: sid('a'), to: sid('a2') },
    open(terminal('a2'), viaBoard)
  ],
  [
    'Session im Feld daneben bekommt eine neue ID',
    split(file('x'), terminal('a')),
    { type: 'follow', from: sid('a'), to: sid('a2') },
    split(file('x'), terminal('a2'))
  ],
  [
    'eine andere Session: nichts',
    open(terminal('a')),
    { type: 'follow', from: sid('b'), to: sid('b2') },
    open(terminal('a'))
  ],
  // Raster, Listen, Features und Board
  ['ins Raster, auch aus dem Vollbild', split(terminal('a'), file('x')), { type: 'grid' }, grid],
  ['ins Archiv', grid, { type: 'page', kind: 'archive' }, archive],
  ['zu den Beendeten', board, { type: 'page', kind: 'ended' }, { kind: 'ended' }],
  // Worktrees (worktree-management/09): die Sessions eines Worktrees oder des Hauptordners
  ['ein Worktree aus dem Raster', grid, { type: 'worktree', path: '/wt/a' }, { kind: 'worktree', path: '/wt/a' }],
  ['der Hauptordner aus dem Board', board, { type: 'worktree', path: null }, { kind: 'worktree', path: null }],
  ['vom Worktree ins Raster', { kind: 'worktree', path: '/wt/a' }, { type: 'grid' }, grid],
  [
    'Session aus der Ansicht des Worktrees',
    { kind: 'worktree', path: '/wt/a' },
    { type: 'show', content: terminal('a') },
    open(terminal('a'))
  ],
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
    expect(next(before, event, fresh(before))).toEqual(after)
  })

  it('ein Ereignis, das nicht passt, liefert dieselbe Ansicht', () => {
    const view = split(terminal('a'), file('x.md'))
    expect(next(view, { type: 'split', edge: 'left', pane: 'p9', content: file('y') }, 'p3')).toBe(view)
    expect(next(view, { type: 'split', edge: 'left', content: file('y') }, 'p1')).toBe(view)
    expect(next(view, { type: 'activate', pane: 'p2' }, 'p3')).toBe(view)
    expect(next(view, { type: 'close', pane: 'p9' }, 'p3')).toBe(view)
    expect(next(view, { type: 'follow', from: sid('x'), to: sid('y') }, 'p3')).toBe(view)
    expect(next(grid, { type: 'leave' }, 'p1')).toBe(grid)
  })

  it('ändert die Ansicht davor nicht', () => {
    const view = open(terminal('a'), viaBoard)
    const copy = structuredClone(view)
    next(view, { type: 'split', edge: 'right', content: file('x') }, 'p2')
    next(view, { type: 'splitRoot', edge: 'top', content: file('x') }, 'p2')
    next(view, { type: 'closeBoard' }, 'p2')
    expect(view).toEqual(copy)
  })
})

describe('move: ein Feld verschieben (app-rahmen/40)', () => {
  it('das Feld behält ID und Inhalt, der Rest folgt layout.move', () => {
    const view = split(terminal('a'), file('x.md'), 'base')
    const after = next(view, { type: 'move', pane: 'p1', target: 'p2', edge: 'right' }, 'p3')
    expect(panes(layoutOf(after)!)).toEqual([
      { kind: 'pane', id: 'p2', content: file('x.md') },
      { kind: 'pane', id: 'p1', content: terminal('a') }
    ])
    expect(activePaneOf(after)?.id).toBe('p1')
  })

  it('ohne Anordnung, an sich selbst und dorthin, wo das Feld liegt: nichts', () => {
    expect(next(grid, { type: 'move', pane: 'p1', target: 'p2', edge: 'left' }, 'p3')).toBe(grid)
    const view = split(terminal('a'), file('x.md'))
    expect(next(view, { type: 'move', pane: 'p1', target: 'p1', edge: 'left' }, 'p3')).toBe(view)
    expect(next(view, { type: 'move', pane: 'p1', target: 'p2', edge: 'left' }, 'p3')).toBe(view)
  })
})

describe('was eine Ansicht zeigt', () => {
  it('das aktive Feld, gleich, auf welcher Seite', () => {
    const view = open(reading('a'), { second: { side: 'left', content: terminal('b') } })
    expect(activePaneOf(view)).toEqual({ kind: 'pane', id: 'p2', content: terminal('b') })
    expect(
      activePaneOf(open(reading('a'), { second: { side: 'left', content: terminal('b'), active: 'base' } }))?.id
    ).toBe('p1')
    expect(activePaneOf(board)).toBeUndefined()
    expect(layoutOf(grid)).toBeUndefined()
  })

  it('nach ✕ eines Feldes ist sein Nachbar aktiv, ein neues Feld bekommt die nächste ID', () => {
    const after = next(split(terminal('a'), file('x')), { type: 'close', pane: 'p1' }, 'p3')
    expect(activePaneOf(after)?.id).toBe('p2')
    const again = next(after, { type: 'split', edge: 'left', content: terminal('b') }, 'p3')
    expect(activePaneOf(again)).toEqual({ kind: 'pane', id: 'p3', content: terminal('b') })
  })

  it('Terminal, Leseansicht und Datei eines Feldes', () => {
    expect(terminalOf(terminal('a'))).toBe('a')
    expect(terminalOf(reading('a'))).toBeUndefined()
    expect(readingOf(reading('a'))).toBe('a')
    expect(readingOf(file('x'))).toBeUndefined()
    expect(fileOf(file('x'))).toBe('x')
    expect(fileOf(undefined)).toBeUndefined()
    // Die Worktree-Kopie ist keine Datei der Umgebung: Speichern, Menü und Explorer meinen sie nie.
    expect(fileOf(copy('x'))).toBeUndefined()
    expect(ticketCopyOf(copy('x'))).toEqual(copy('x'))
    expect(ticketCopyOf(file('x'))).toBeUndefined()
  })

  it('das Board darunter', () => {
    expect(viaOf(board)).toEqual({ kind: 'board', feature: 'f' })
    expect(viaOf(features)).toEqual({ kind: 'features' })
    expect(viaOf(open(file('x'), viaFeatures))).toEqual({ kind: 'features' })
    expect(viaOf(grid)).toBeUndefined()
    expect(viaOf({ kind: 'board', feature: 'f', epic: 'welt' })).toEqual({ kind: 'board', feature: 'f', epic: 'welt' })
  })
})
