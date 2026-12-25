import { describe, expect, it } from 'vitest'
import { advance, viewOf, type Frame } from '@src/renderer/src/frame/main-view'
import { panes, setPaneLocked, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { canMoveToTab, movePaneToTab, moveTargetsOf } from '@src/renderer/src/frame/tab-move'
import { frontTab, tabById } from '@src/renderer/src/frame/tabs'
import type { View } from '@src/renderer/src/frame/view-history'
import { frameOf } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

/** Ein Feld in einen anderen Tab verschieben (app-rahmen/100, Plan `tabs.md`, Tickets). */

const file = (path: string): Content => ({ kind: 'file', path })
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const open = (layout: Layout): View => ({ kind: 'open', layout })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', terminal('s'))
const layoutOfTab = (frame: Frame, id: number): Layout => {
  const view = tabById(frame.tabs, id)?.view
  if (view?.kind !== 'open') throw new Error(`Tab ${id} zeigt keine Anordnung`)
  return view.layout
}
const ids = (layout: Layout): string[] => panes(layout).map(({ id }) => id)
const contents = (layout: Layout): (Content | undefined)[] => panes(layout).map(({ content }) => content)

/** Vorn ein unbenannter Workspace-Tab mit Datei und Session, dahinter ein gespeicherter mit zwei Feldern. */
const twoWorkspaces = (): Frame =>
  frameOf(
    [
      { kind: 'workspace', view: open(two) },
      {
        kind: 'workspace',
        workspaceId: 'w',
        view: open({ ...split(single('p3', file('b.md')), 'p3', 'right', 'p4', file('c.md')), active: 'p3' })
      },
      { kind: 'loose', view: { kind: 'board', feature: 'f' } }
    ],
    { front: 0 }
  )

describe('Feld in einen anderen Tab (app-rahmen/100)', () => {
  it('verlässt seinen Platz wie beim Schließen und steht im Ziel rechts neben dessen aktivem Feld, mit seiner ID; das Ziel kommt nach vorn', () => {
    const after = advance(twoWorkspaces(), { type: 'move-to-tab', pane: 'p2', tab: 1 })
    expect(ids(layoutOfTab(after, 0))).toEqual(['p1'])
    expect(ids(layoutOfTab(after, 1))).toEqual(['p3', 'p2', 'p4'])
    expect(contents(layoutOfTab(after, 1))[1]).toEqual(terminal('s'))
    expect(layoutOfTab(after, 1).active).toBe('p2')
    expect(frontTab(after.tabs)?.id).toBe(1)
    // Der Workspace-Tab vorn ist der zuletzt benutzte.
    expect(after.tabs.workspace).toBe(1)
  })

  it('ein leeres aktives Feld im Ziel macht dem Feld Platz', () => {
    const before = frameOf(
      [
        { kind: 'workspace', view: open(two) },
        { kind: 'workspace', view: open(single('p5')) }
      ],
      { front: 0 }
    )
    const after = advance(before, { type: 'move-to-tab', pane: 'p1', tab: 1 })
    expect(layoutOfTab(after, 1)).toEqual(single('p1', file('a.md')))
  })

  it('ein unbenannter Workspace-Tab, der leer wird, schließt sich; ein gespeicherter bleibt mit einem leeren Feld', () => {
    const unnamed = frameOf(
      [
        { kind: 'workspace', view: open(single('p1', file('a.md'))) },
        { kind: 'workspace', view: open(single('p2', file('b.md'))) }
      ],
      { front: 0 }
    )
    const closed = advance(unnamed, { type: 'move-to-tab', pane: 'p1', tab: 1 })
    expect(closed.tabs.list.map(({ id }) => id)).toEqual([1])
    expect(ids(layoutOfTab(closed, 1))).toEqual(['p2', 'p1'])

    const saved = frameOf(
      [
        { kind: 'workspace', workspaceId: 'w', view: open(single('p1', file('a.md'))) },
        { kind: 'workspace', view: open(single('p2', file('b.md'))) }
      ],
      { front: 0, paneCount: 9 }
    )
    const kept = advance(saved, { type: 'move-to-tab', pane: 'p1', tab: 1 })
    expect(kept.tabs.list.map(({ id }) => id)).toEqual([0, 1])
    // Ein neues, leeres Feld: Die ID des Felds ist mit ihm umgezogen.
    expect(layoutOfTab(kept, 0)).toEqual(single('p10'))
    expect(kept.paneCount).toBe(10)
  })

  it('auch ein leer gewordener unbenannter Tab mit mehreren leeren Feldern schließt sich', () => {
    const before = frameOf(
      [
        { kind: 'workspace', view: open(split(single('p1', file('a.md')), 'p1', 'right', 'p2')) },
        { kind: 'workspace', view: open(single('p3', file('b.md'))) }
      ],
      { front: 0 }
    )
    expect(advance(before, { type: 'move-to-tab', pane: 'p1', tab: 1 }).tabs.list.map(({ id }) => id)).toEqual([1])
  })

  it('ohne Ziel kommt es in einen neuen, unbenannten Workspace-Tab rechts neben dem vorderen', () => {
    const after = advance(twoWorkspaces(), { type: 'move-to-tab', pane: 'p1' })
    const fresh = after.tabs.list[1]!
    expect(fresh).toMatchObject({ kind: 'workspace', number: 3 })
    expect(fresh.view).toEqual(open(single('p1', file('a.md'))))
    expect(frontTab(after.tabs)?.id).toBe(fresh.id)
    expect(ids(layoutOfTab(after, 0))).toEqual(['p2'])
  })

  it('aus dem losen Tab kommt die Datei in den Workspace-Tab, der lose zeigt wieder, was darunter war', () => {
    const before = frameOf(
      [
        { kind: 'workspace', view: open(single('p1', terminal('s'))) },
        {
          kind: 'loose',
          view: { kind: 'open', layout: single('p2', file('a.md')), via: { kind: 'board', feature: 'f' } }
        }
      ],
      { front: 1 }
    )
    const after = advance(before, { type: 'move-to-tab', pane: 'p2', tab: 0 })
    expect(ids(layoutOfTab(after, 0))).toEqual(['p1', 'p2'])
    expect(tabById(after.tabs, 1)?.view).toEqual({ kind: 'board', feature: 'f' })
    expect(viewOf(after)).toEqual(tabById(after.tabs, 0)?.view)
  })

  it('auf den eigenen Tab, einen losen oder festen Tab, ohne Inhalt oder gesperrt ändert sich nichts', () => {
    const frame = twoWorkspaces()
    const unchanged = (one: Frame, pane: string, tab?: number): void =>
      expect(movePaneToTab(one.tabs, pane, tab, () => 'p99')).toBe(one.tabs)
    unchanged(frame, 'p1', 0)
    unchanged(frame, 'p1', 2)
    unchanged(frame, 'p9', 1)
    const locked = frameOf([
      { kind: 'workspace', view: open(setPaneLocked(two, 'p1', true)) },
      { kind: 'workspace', view: open(single('p3')) }
    ])
    unchanged(locked, 'p1', 1)
    const empty = frameOf([
      { kind: 'workspace', view: open(split(single('p1'), 'p1', 'right', 'p2', file('a.md'))) },
      { kind: 'workspace', view: open(single('p3')) }
    ])
    unchanged(empty, 'p1', 1)
    expect(canMoveToTab(empty.tabs, 'p1')).toBe(false)
    expect(canMoveToTab(empty.tabs, 'p2')).toBe(true)
  })

  it('Ziele sind die Workspace-Tabs außer dem eigenen, in der Folge der Leiste', () => {
    const frame = twoWorkspaces()
    expect(moveTargetsOf(frame.tabs, 'p1').map(({ id }) => id)).toEqual([1])
    expect(moveTargetsOf(frame.tabs, 'p3').map(({ id }) => id)).toEqual([0])
  })
})
