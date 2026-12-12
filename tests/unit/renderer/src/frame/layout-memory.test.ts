import { describe, expect, it } from 'vitest'
import { panes, single, split, type Layout } from '@src/renderer/src/frame/layout'
import {
  fromStored,
  miniature,
  refresh,
  resolveWith,
  storedPaneCount,
  toStored
} from '@src/renderer/src/frame/layout-memory'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import type { Session } from '@src/shared/session'
import { session } from '../../../builders'
import { sid, sids } from '@tests/fakes/session-id'

const readOnly = (one: Session): boolean => one.location === 'terminal' || one.location === 'nowhere'
const file = (path: string) => ({ kind: 'file' as const, path })
const shell = (id: string) => ({ kind: 'shell' as const, shell: id })
const terminal = (id: string) => ({ kind: 'session' as const, id: sid(id), reading: false })

/** Drei Felder: links eine Datei, rechts oben die Session a, rechts unten die Session b (aktiv). */
const remembered: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: file('docs/notiz.md') },
      {
        kind: 'split',
        direction: 'column',
        children: [
          { kind: 'pane', content: terminal('a') },
          { kind: 'pane', content: terminal('b') }
        ],
        shares: [40, 60]
      }
    ],
    shares: [30, 70]
  },
  active: 2
}

const running = (id: string, fields: Partial<Session> = {}) => session({ id, location: 'background', ...fields })
const contents = (layout: Layout | undefined) => (layout ? panes(layout).map(({ content }) => content) : undefined)

describe('toStored (app-rahmen/43)', () => {
  it('stellt die Sperre eines gemerkten Feldes beim Laden wieder her', () => {
    const stored = toStored(single('p1', file('docs/notiz.md'), true))!
    expect(stored.root).toMatchObject({ locked: true })
    expect(fromStored(stored, 7, (content) => content)?.root).toMatchObject({ id: 'p7', locked: true })
  })

  it('merkt Baum, Inhalte mit Pfad relativ zur Umgebung, Anteile und das aktive Feld als Stelle, ohne IDs', () => {
    const layout = split(single('p4', file('docs/notiz.md')), 'p4', 'right', 'p7', terminal('a'))
    expect(toStored(layout)).toEqual({
      root: {
        kind: 'split',
        direction: 'row',
        children: [
          { kind: 'pane', content: file('docs/notiz.md') },
          { kind: 'pane', content: terminal('a') }
        ],
        shares: [50, 50]
      },
      active: 1
    })
  })

  it('lässt leere Felder weg; ihre Nachbarn bekommen den Platz, und ohne Inhalt bleibt nichts', () => {
    const withEmpty = split(single('p1', terminal('a')), 'p1', 'right', 'p2')
    expect(toStored(withEmpty)).toEqual({ root: { kind: 'pane', content: terminal('a') }, active: 0 })
    expect(toStored(single('p1'))).toBeUndefined()
  })

  it('merkt die Worktree-Kopie eines Tickets nicht; ihr Nachbar bekommt den Platz (worktree-management/23)', () => {
    const copy = { kind: 'ticketCopy' as const, path: 'docs/notiz.md', worktree: '/repo.worktrees/alpha' }
    const withCopy = split(single('p1', terminal('a')), 'p1', 'right', 'p2', copy)
    expect(toStored(withCopy)).toEqual({ root: { kind: 'pane', content: terminal('a') }, active: 0 })
    // Solange das Fenster lebt, bleibt sie beim Auffrischen stehen.
    expect(contents(refresh(withCopy, resolveWith([running('a')], readOnly)))).toEqual([terminal('a'), copy])
  })

  it('merkt die Datei eines Worktrees neben dem Ordner nicht (worktree-management/16)', () => {
    const file = { kind: 'worktreeFile' as const, path: 'src/main.ts', worktree: '/repo.worktrees/alpha' }
    const withFile = split(single('p1', terminal('a')), 'p1', 'right', 'p2', file)
    expect(toStored(withFile)).toEqual({ root: { kind: 'pane', content: terminal('a') }, active: 0 })
    expect(contents(refresh(withFile, resolveWith([running('a')], readOnly)))).toEqual([terminal('a'), file])
  })

  it('merkt Shells mit ihrer Nummer, damit ihr Feld das Neuladen übersteht (terminal/48)', () => {
    const withShell = split(single('p1', terminal('a')), 'p1', 'right', 'p2', shell('1'))
    const stored = toStored(withShell)!
    expect(stored.active).toBe(1)
    expect(stored.root).toEqual({
      kind: 'split',
      direction: 'row',
      children: [
        { kind: 'pane', content: terminal('a') },
        { kind: 'pane', content: shell('1') }
      ],
      shares: expect.any(Array)
    })
  })

  it('nach dem Neuladen kommen die Felder der Shells zurück, die das Fenster noch hat; nach einem Neustart fallen sie weg (terminal/48)', () => {
    const stored = toStored(split(single('p1', terminal('a')), 'p1', 'right', 'p2', shell('1')))!
    const reloaded = fromStored(stored, 1, resolveWith([running('a')], readOnly, { shells: new Set(['1']) }))!
    expect(contents(reloaded)).toEqual([terminal('a'), shell('1')])
    expect(reloaded.active).toBe('p2')
    const restarted = fromStored(stored, 1, resolveWith([running('a')], readOnly))!
    expect(contents(restarted)).toEqual([terminal('a')])
  })
})

describe('fromStored: das Laden (app-rahmen/43)', () => {
  it('baut die Anordnung mit neuen IDs ab der genannten Nummer, mit dem gemerkten aktiven Feld', () => {
    const layout = fromStored(remembered, 5, resolveWith([running('a'), running('b')], readOnly))!
    expect(panes(layout).map(({ id }) => id)).toEqual(['p5', 'p6', 'p7'])
    expect(layout.active).toBe('p7')
    expect(contents(layout)).toEqual([file('docs/notiz.md'), terminal('a'), terminal('b')])
    expect(storedPaneCount(remembered)).toBe(3)
  })

  it('zeigt eine inzwischen beendete Session als Leseansicht im selben Feld', () => {
    const layout = fromStored(
      remembered,
      1,
      resolveWith([running('a'), session({ id: 'b', location: 'nowhere', status: 'ended' })], readOnly)
    )
    expect(contents(layout)).toEqual([
      file('docs/notiz.md'),
      terminal('a'),
      { kind: 'session', id: 'b', reading: true }
    ])
    expect(layout?.active).toBe('p3')
  })

  it('lässt eine gelöschte Datei und eine archivierte Session wegfallen; die Nachbarn bekommen den Platz', () => {
    const layout = fromStored(
      remembered,
      1,
      resolveWith([running('a', { archived: true }), running('b')], readOnly, { missing: new Set(['docs/notiz.md']) })
    )!
    expect(contents(layout)).toEqual([terminal('b')])
    expect(layout.root).toEqual({ kind: 'pane', id: 'p3', content: terminal('b') })
    expect(layout.active).toBe('p3')
  })

  it('lässt eine gelöschte Session wegfallen; fällt das aktive Feld weg, wird sein Nachbar aktiv', () => {
    const layout = fromStored(remembered, 1, resolveWith([running('a')], readOnly))!
    expect(contents(layout)).toEqual([file('docs/notiz.md'), terminal('a')])
    expect(layout.active).toBe('p2')
    // Der Platz der rechten Spalte bleibt bei ihr: 30 zu 70.
    expect(layout.root).toMatchObject({ kind: 'split', shares: [30, 70] })
  })

  it('stellt eine Session mit neuer ID (/clear, replaces) in dasselbe Feld', () => {
    const layout = fromStored(
      remembered,
      1,
      resolveWith([running('a2', { replaces: sids('a') }), running('b')], readOnly)
    )!
    expect(contents(layout)).toEqual([file('docs/notiz.md'), terminal('a2'), terminal('b')])
    expect(panes(layout)[1]!.id).toBe('p2')
  })

  it('gibt keine Anordnung, wenn alles wegfällt', () => {
    expect(
      fromStored(remembered, 1, resolveWith([], readOnly, { missing: new Set(['docs/notiz.md']) }))
    ).toBeUndefined()
  })

  it('verteilt Anteile neu, die nicht 100 ergeben', () => {
    const odd: StoredLayout = { ...remembered, root: { ...remembered.root, shares: [1, 3] } as StoredLayout['root'] }
    expect(fromStored(odd, 1, resolveWith([running('a'), running('b')], readOnly))?.root).toMatchObject({
      shares: [25, 75]
    })
  })
})

describe('refresh', () => {
  it('behält mit keepUnknown Sessions, die die Liste noch nicht kennt, und schließt eine doppelte', () => {
    const layout = split(
      split(single('p1', terminal('x')), 'p1', 'right', 'p2', terminal('a')),
      'p2',
      'right',
      'p3',
      terminal('a2')
    )
    const today = refresh(
      layout,
      resolveWith([running('a2', { replaces: sids('a') })], readOnly, { keepUnknown: true })
    )
    expect(contents(today)).toEqual([terminal('x'), terminal('a2')])
  })

  it('behält nur Shells, die das Fenster noch hat (terminal/42)', () => {
    const layout = split(single('p1', shell('1')), 'p1', 'right', 'p2', shell('2'))
    const today = refresh(layout, resolveWith([], readOnly, { shells: new Set(['2']) }))
    expect(contents(today)).toEqual([shell('2')])
    expect(refresh(layout, resolveWith([], readOnly))).toBeUndefined()
  })
})

describe('miniature', () => {
  it('zeichnet jedes Feld als Rechteck in 22 × 15, das aktive markiert', () => {
    const layout = split(single('p1', terminal('a')), 'p1', 'right', 'p2', terminal('b'))
    expect(miniature(layout)).toEqual([
      { x: 0.5, y: 0.5, width: 10, height: 14, active: false },
      { x: 11.5, y: 0.5, width: 10, height: 14, active: true }
    ])
  })
})
