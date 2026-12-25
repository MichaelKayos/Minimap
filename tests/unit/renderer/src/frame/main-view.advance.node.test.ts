import { describe, expect, it } from 'vitest'
import { leavingOf, leftContents } from '@src/renderer/src/frame/content-queries'
import {
  advance,
  arrangementOf,
  heldLayoutsOf,
  mountedLayoutsOf,
  viewOf,
  workspaceFrame,
  type Frame,
  type Step
} from '@src/renderer/src/frame/main-view'
import { panes, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { frontTab, initialTabs, retainedTab, settleTabs } from '@src/renderer/src/frame/tabs'
import type { View } from '@src/renderer/src/frame/view-history'
import { frameOf } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

/** Wohin ein Schritt geht (app-rahmen/92, Plan `tabs.md`): loser Tab, Workspace-Tab, ein Zuhause. */

const file = (path: string): Content => ({ kind: 'file', path })
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const reading = (id: string): Content => ({ kind: 'session', id: sid(id), reading: true })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md'))
const three = split(two, 'p2', 'right', 'p3', terminal('s'))
const workspace: View = { kind: 'open', layout: three }
const board: View = { kind: 'board', feature: 'f' }
const run = (frame: Frame, ...steps: Step[]): Frame => steps.reduce(advance, frame)
const kinds = (frame: Frame): string[] => frame.tabs.list.map(({ kind }) => kind)
const contents = (frame: Frame): (Content | undefined)[] => {
  const view = viewOf(frame)
  return view.kind === 'open' ? panes(view.layout).map(({ content }) => content) : []
}
/** Ein Workspace-Tab mit drei Feldern, vorn. */
const inWorkspace = (): Frame => frameOf([{ kind: 'workspace', view: workspace }])

describe('loser Tab', () => {
  it('eine Seite aus dem Workspace: Der lose Tab entsteht rechts daneben, der Workspace-Tab bleibt', () => {
    const after = advance(inWorkspace(), { type: 'features' })
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    expect(viewOf(after)).toEqual({ kind: 'features' })
    expect(after.tabs.list[0]!.view).toBe(workspace)
  })

  it('ersetzt seinen Inhalt; es gibt nie einen zweiten', () => {
    const after = run(inWorkspace(), { type: 'features' }, { type: 'page', kind: 'archive' }, { type: 'grid' })
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    expect(viewOf(after)).toEqual({ kind: 'grid' })
  })

  it('was allein gezeigt wird, kommt aus dem Workspace in den losen Tab statt das aktive Feld zu ersetzen', () => {
    const after = advance(inWorkspace(), { type: 'show', content: file('c.md') })
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    expect(contents(after)).toEqual([file('c.md')])
    expect(after.tabs.list[0]!.view).toBe(workspace)
  })

  it('Öffnen im Workspace-Tab vorn gibt ein neues Feld daneben (Entscheidung 22)', () => {
    const after = advance(inWorkspace(), { type: 'open', content: file('c.md'), edge: 'right' })
    expect(kinds(after)).toEqual(['workspace'])
    expect(contents(after)).toHaveLength(4)
  })

  it('Öffnen von einer Seite: im losen Tab, nicht im Workspace dahinter', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'open', content: file('c.md'), edge: 'right' })
    expect(frontTab(after.tabs)?.kind).toBe('loose')
    expect(contents(after)).toEqual([file('c.md')])
    expect(arrangementOf(after)).toBe(three)
  })

  it('aus einer festen Seite öffnet ein Link im losen Tab; die feste Seite bleibt (Entscheidung 23)', () => {
    const kept = frameOf([{ kind: 'kept', view: board }])
    const after = advance(kept, { type: 'show', content: terminal('t') })
    expect(kinds(after)).toEqual(['kept', 'loose'])
    expect(after.tabs.list[0]!.view).toBe(board)
  })

  it('der Start einer neuen Session kommt in den losen Tab', () => {
    const after = advance(inWorkspace(), { type: 'starting' })
    expect(viewOf(after).kind).toBe('starting')
    expect(kinds(after)).toEqual(['workspace', 'loose'])
  })
})

describe('ein Zuhause', () => {
  it('steht die Session schon in einem Tab, kommt er nach vorn und ihr Feld wird aktiv; kein neuer Tab', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'show', content: reading('s') })
    expect(frontTab(after.tabs)?.id).toBe(0)
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    const view = viewOf(after)
    expect(view.kind === 'open' && view.layout.active).toBe('p3')
  })

  it('auch eine Datei und eine Seite mit gleichem Schlüssel (Entscheidung 15)', () => {
    const frame = frameOf([
      { kind: 'kept', view: board },
      { kind: 'workspace', view: workspace }
    ])
    expect(frontTab(advance(frame, { type: 'board', feature: 'f' }).tabs)?.id).toBe(0)
    expect(
      frontTab(
        advance(advance(frame, { type: 'front-tab', tab: 0 }), { type: 'open', content: file('a.md'), edge: 'right' })
          .tabs
      )?.id
    ).toBe(1)
    expect(advance(frame, { type: 'board', feature: 'g' }).tabs.list).toHaveLength(3)
  })

  it('„In neuem Tab öffnen“ legt einen festen Tab an, außer das Ziel steht schon in einem', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const opened = advance(page, { type: 'open-tab', content: file('c.md') })
    expect(kinds(opened)).toEqual(['workspace', 'loose', 'kept'])
    expect(contents(opened)).toEqual([file('c.md')])
    const home = advance(page, { type: 'open-tab', content: file('a.md') })
    expect(frontTab(home.tabs)?.id).toBe(0)
    expect(kinds(advance(page, { type: 'open-tab', view: { kind: 'archive' } }))).toEqual([
      'workspace',
      'loose',
      'kept'
    ])
  })

  it('„Tab behalten“ macht den losen Tab fest; die nächste Seite bekommt einen neuen losen', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const kept = advance(page, { type: 'keep-tab', tab: 1 })
    expect(kinds(advance(kept, { type: 'page', kind: 'archive' }))).toEqual(['workspace', 'kept', 'loose'])
  })
})

describe('Teilen macht den Tab zum Workspace-Tab', () => {
  it('Teilen im losen Tab: Er wird zum Workspace-Tab und der zuletzt benutzte', () => {
    const alone = advance(initialTabsFrame(), { type: 'show', content: file('a.md') })
    const shared = advance(alone, { type: 'split', edge: 'right', content: file('b.md') })
    expect(kinds(shared)).toEqual(['workspace'])
    expect(shared.tabs.workspace).toBe(0)
  })

  it('Teilen ohne Anordnung vorn: ein Inhalt kommt in den losen Tab (Entscheidung 22), ein leeres Feld in den Workspace-Tab', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const beside = advance(page, { type: 'split', edge: 'right', content: file('c.md') })
    expect(frontTab(beside.tabs)?.kind).toBe('loose')
    expect(contents(beside)).toEqual([file('c.md')])
    expect(arrangementOf(beside)).toBe(three)
    const empty = advance(page, { type: 'splitRoot', edge: 'right' })
    expect(frontTab(empty.tabs)?.id).toBe(0)
    expect(contents(empty)).toHaveLength(4)
  })
})

describe('der zuletzt benutzte Workspace-Tab (Entscheidung 20)', () => {
  it('bleibt hinter einer Seite montiert; Workspace → Board → Session → Workspace baut nichts neu auf', () => {
    const board = run(inWorkspace(), { type: 'features' })
    const session = advance(board, { type: 'show', content: terminal('t') })
    expect(retainedTab(session.tabs)?.id).toBe(0)
    expect(mountedLayoutsOf(session)).toEqual([layoutOf(viewOf(session)), three])
    const back = advance(session, { type: 'front-tab', tab: 0 })
    expect(viewOf(back)).toBe(workspace)
    expect(leavingOf(mountedLayoutsOf(board), mountedLayoutsOf(back))).toEqual([])
  })

  it('der Bereich Workspace bringt ihn nach vorn, ohne ihn entsteht einer mit einem leeren Feld', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    expect(viewOf(advance(page, { type: 'workspace' }))).toBe(workspace)
    const fresh = advance(initialTabsFrame(), { type: 'workspace' })
    expect(kinds(fresh)).toEqual(['loose', 'workspace'])
    expect(contents(fresh)).toEqual([undefined])
  })

  it('„◀“ im Workspace-Tab zeigt das Raster im losen Tab; der Workspace bleibt', () => {
    const after = advance(inWorkspace(), { type: 'leave' })
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    expect(viewOf(after)).toEqual({ kind: 'grid' })
  })

  it('ein gespeicherter Workspace füllt den Workspace-Tab und bringt ihn nach vorn', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const switched = workspaceFrame(page, single('p7', file('z.md')))
    expect(frontTab(switched.tabs)?.id).toBe(0)
    expect(contents(switched)).toEqual([file('z.md')])
  })
})

describe('Workspace-Tabs (app-rahmen/93)', () => {
  const saved = single('p1', file('z.md'))

  it('ein gespeicherter Workspace öffnet als eigener Tab rechts neben dem vorderen, mit neuen Feld-IDs', () => {
    const before = inWorkspace()
    const after = advance(before, { type: 'workspace-tab', workspaceId: 'w1', layout: saved })
    expect(kinds(after)).toEqual(['workspace', 'workspace'])
    expect(frontTab(after.tabs)).toMatchObject({ id: 1, workspaceId: 'w1' })
    expect(after.tabs.list[0]!.view).toBe(workspace)
    expect(contents(after)).toEqual([file('z.md')])
    expect(panes(arrangementOf(after)!)[0]!.id).toBe('p10')
    expect(after.paneCount).toBe(10)
  })

  it('ist er schon offen, kommt sein Tab nach vorn, unverändert', () => {
    const opened = advance(inWorkspace(), { type: 'workspace-tab', workspaceId: 'w1', layout: saved })
    const back = advance(opened, { type: 'front-tab', tab: 0 })
    const again = advance(back, { type: 'workspace-tab', workspaceId: 'w1', layout: two })
    expect(frontTab(again.tabs)?.id).toBe(1)
    expect(again.tabs.list[1]!.view).toBe(opened.tabs.list[1]!.view)
    expect(again.tabs.list).toHaveLength(2)
  })

  it('„+“: ein leerer, unbenannter Workspace-Tab „Workspace 2“ rechts neben dem vorderen', () => {
    const start = inWorkspace()
    const after = advance({ ...start, tabs: settleTabs(start.tabs) }, { type: 'workspace-tab' })
    expect(frontTab(after.tabs)).toMatchObject({ id: 1, kind: 'workspace', number: 2 })
    expect(frontTab(after.tabs)?.workspaceId).toBeUndefined()
    expect(contents(after)).toEqual([undefined])
  })

  it('Schließen eines Tabs dahinter nennt seine Felder, deren Inhalt das Fenster verlässt; ein Wechsel keins', () => {
    const opened = advance(inWorkspace(), { type: 'workspace-tab', workspaceId: 'w1', layout: saved })
    const closed = advance(opened, { type: 'close-tab', tab: 0 })
    expect(leavingOf(heldLayoutsOf(opened), heldLayoutsOf(closed))).toEqual(['p1', 'p2', 'p3'])
    const switched = advance(opened, { type: 'front-tab', tab: 0 })
    expect(leavingOf(heldLayoutsOf(opened), heldLayoutsOf(switched))).toEqual([])
  })
})

describe('Felder in Tabs dahinter', () => {
  it('Aktivieren eines Feldes bringt seinen Tab nach vorn', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'activate', pane: 'p1' })
    expect(frontTab(after.tabs)?.id).toBe(0)
  })

  it('Ersetzen ändert den Tab dahinter, ohne ihn nach vorn zu bringen', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'replace', pane: 'p1', content: file('z.md') })
    expect(frontTab(after.tabs)?.kind).toBe('loose')
    expect(panes(arrangementOf(after)!).map(({ content }) => content)[0]).toEqual(file('z.md'))
  })

  it('eine Session mit neuer ID folgt in jedem Tab', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'follow', from: sid('s'), to: sid('s2') })
    expect(panes(arrangementOf(after)!).map(({ content }) => content)).toContainEqual(terminal('s2'))
  })
})

describe('Schließen', () => {
  const alone: Frame = frameOf([{ kind: 'workspace', view: { kind: 'open', layout: single('p1', file('a.md')) } }])

  it('das letzte Feld eines Workspace-Tabs bleibt als leeres Feld stehen', () => {
    const closed = advance(alone, { type: 'close-pane', pane: 'p1' })
    expect(viewOf(closed)).toEqual({ kind: 'open', layout: single('p1', undefined) })
    expect(advance(closed, { type: 'close-pane', pane: 'p1' })).toBe(closed)
  })

  it('das Feld allein im losen Tab geht zurück ins Board darunter', () => {
    const fromBoard = frameOf([{ kind: 'loose', view: board }])
    const shown = advance(fromBoard, { type: 'show', content: file('a.md') })
    const pane = layoutOf(viewOf(shown))!.active
    expect(viewOf(advance(shown, { type: 'close-pane', pane }))).toEqual(board)
  })

  it('was es nicht mehr gibt (`drop-pane`), schließt auch ein gesperrtes Feld', () => {
    const locked = advance(alone, { type: 'lock-pane', pane: 'p1', locked: true })
    expect(advance(locked, { type: 'close-pane', pane: 'p1' })).toBe(locked)
    expect(contents(advance(locked, { type: 'drop-pane', pane: 'p1' }))).toEqual([undefined])
  })

  it('in einer Teilung bekommt der Nachbar den Platz', () => {
    const closed = advance(inWorkspace(), { type: 'close-pane', pane: 'p1' })
    expect(contents(closed)).toEqual([file('b.md'), terminal('s')])
  })

  it('einen Tab schließen: Was nur dort stand, verlässt die montierten Felder', () => {
    const page = advance(inWorkspace(), { type: 'show', content: file('c.md') })
    const closed = advance(page, { type: 'close-tab', tab: 1 })
    expect(frontTab(closed.tabs)?.id).toBe(0)
    expect(leftContents(mountedLayoutsOf(page), mountedLayoutsOf(closed))).toEqual([file('c.md')])
  })
})

describe('Zurück und Vor', () => {
  it('eine Seite aus dem Verlauf kommt in den losen Tab und ersetzt den Workspace nicht', () => {
    const after = advance(inWorkspace(), { type: 'restore', view: board })
    expect(kinds(after)).toEqual(['workspace', 'loose'])
    expect(viewOf(after)).toEqual(board)
  })

  it('eine Anordnung kommt in den vorderen Tab und holt nichts aus einem anderen (app-rahmen/96)', () => {
    const page = advance(inWorkspace(), { type: 'grid' })
    const after = advance(page, { type: 'restore', view: { kind: 'open', layout: two } })
    expect(frontTab(after.tabs)?.id).toBe(1)
    expect(after.tabs.list).toHaveLength(2)
    expect(contents(after)).toEqual([undefined, undefined])
    expect(after.tabs.list[0]!.view).toBe(page.tabs.list[0]!.view)
  })

  it('im Workspace-Tab kommt eine frühere Anordnung in ihn zurück', () => {
    const earlier: View = { kind: 'open', layout: single('p1', file('a.md')) }
    const after = advance(inWorkspace(), { type: 'restore', view: earlier })
    expect(frontTab(after.tabs)?.id).toBe(0)
    expect(kinds(after)).toEqual(['workspace'])
    expect(contents(after)).toEqual([file('a.md')])
  })

  it('das Vergrößern endet', () => {
    const big: Frame = { ...inWorkspace(), maximized: 'p1' }
    expect(advance(big, { type: 'restore', view: { kind: 'archive' } }).maximized).toBeUndefined()
  })
})

describe('reshape', () => {
  it('ändert nur eine gezeigte Anordnung', () => {
    const swapped = advance(inWorkspace(), { type: 'reshape', change: (layout) => ({ ...layout, active: 'p1' }) })
    expect(layoutOf(viewOf(swapped))?.active).toBe('p1')
    const grid = initialTabsFrame()
    expect(advance(grid, { type: 'reshape', change: (layout) => layout })).toBe(grid)
  })
})

describe('leavingOf und leftContents', () => {
  it('ohne Anordnung danach gehen alle Felder; was bleibt, geht nicht', () => {
    expect(leavingOf([two], [])).toEqual(['p1', 'p2'])
    expect(leavingOf([], [two])).toEqual([])
    expect(leavingOf([two], [single('p2', file('b.md'))])).toEqual(['p1'])
    expect(leavingOf([two], [single('p9', file('a.md')), single('p8', file('b.md'))])).toEqual([])
    expect(leftContents([two], [single('p2', file('b.md'))])).toEqual([file('a.md')])
    expect(leftContents([], [two])).toEqual([])
  })
})

function initialTabsFrame(): Frame {
  return { tabs: initialTabs(), paneCount: 0 }
}

function layoutOf(view: View): Layout | undefined {
  return view.kind === 'open' ? view.layout : undefined
}
