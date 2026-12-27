import { describe, expect, it } from 'vitest'
import { advance, arrangementOf, viewOf, workspaceFrame, type Frame } from '@src/renderer/src/frame/main-view'
import { panes, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { frontTab, withoutHomesElsewhere } from '@src/renderer/src/frame/tabs'
import type { View } from '@src/renderer/src/frame/view-history'
import { frameOf } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

/** Ein Zuhause über alle Tabs und wohin Neues kommt (app-rahmen/94, Plan `tabs.md`, Entscheidungen 3, 22, 23). */

const file = (path: string): Content => ({ kind: 'file', path })
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const shell = (id: string): Content => ({ kind: 'shell', shell: id })
const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', terminal('s'))
const workspace: View = { kind: 'open', layout: two }
const board: View = { kind: 'board', feature: 'f' }
const kinds = (frame: Frame): string[] => frame.tabs.list.map(({ kind }) => kind)
const contents = (layout: Layout | undefined): (Content | undefined)[] =>
  layout ? panes(layout).map(({ content }) => content) : []
const shown = (frame: Frame): (Content | undefined)[] => {
  const view = viewOf(frame)
  return view.kind === 'open' ? contents(view.layout) : []
}
/** Ein Workspace-Tab mit Datei und Session dahinter, vorn eine Seite im losen Tab. */
const pageInFront = (page: View = { kind: 'grid' }): Frame =>
  frameOf(
    [
      { kind: 'workspace', view: workspace },
      { kind: 'loose', view: page }
    ],
    { front: 1 }
  )

describe('ein Zuhause über alle Tabs (Entscheidung 3)', () => {
  it('ohne Zuhause woanders bleibt eine Anordnung dieselbe; mit leert sich nur das Feld des Inhalts', () => {
    const tabs = pageInFront().tabs
    const saved = split(single('p7', file('a.md')), 'p7', 'right', 'p8', file('z.md'))
    expect(withoutHomesElsewhere(single('p9', file('z.md')), tabs)).toEqual(single('p9', file('z.md')))
    expect(contents(withoutHomesElsewhere(saved, tabs))).toEqual([undefined, file('z.md')])
    // Der eigene Tab zählt nicht als woanders.
    expect(withoutHomesElsewhere(two, tabs, 0)).toBe(two)
  })

  it('ein gespeicherter Workspace als Tab öffnet wie gespeichert; was ein anderer Tab hielt, zieht um, sein Feld dort wird leer', () => {
    const saved = split(single('p1', terminal('s')), 'p1', 'right', 'p2', file('z.md'))
    const before = frameOf(
      [
        { kind: 'workspace', view: workspace },
        { kind: 'loose', view: { kind: 'open', layout: single('p3', shell('1')) } },
        { kind: 'kept', view: board }
      ],
      { front: 2, paneCount: 3 }
    )
    const after = advance(before, { type: 'workspace-tab', workspaceId: 'w1', layout: saved })
    expect(frontTab(after.tabs)?.workspaceId).toBe('w1')
    expect(shown(after)).toEqual([terminal('s'), file('z.md')])
    // Die Felder des neuen Tabs bekommen neue IDs, wie `adoptIds` sie ohne Anordnung vergibt.
    expect(panes(arrangementOf(after)!).map(({ id }) => id)).toEqual(['p4', 'p5'])
    expect(after.paneCount).toBe(5)
    // Der andere Tab bleibt offen, mit denselben Feldern; nur das Feld der Session ist leer, die Datei bleibt.
    const first = after.tabs.list[0]!.view
    expect(first.kind === 'open' && panes(first.layout).map(({ id }) => id)).toEqual(['p1', 'p2'])
    expect(contents(first.kind === 'open' ? first.layout : undefined)).toEqual([file('a.md'), undefined])
    // Was nichts mit dem Workspace zu tun hat, bleibt derselbe Stand.
    expect(after.tabs.list[1]!.view).toBe(before.tabs.list[1]!.view)
    expect(after.tabs.list[2]!.view).toBe(board)
    expect(kinds(after)).toEqual(['workspace', 'loose', 'kept', 'workspace'])
  })

  it('ein gespeicherter Workspace, der alles eines anderen Tabs hält: Der Tab bleibt mit leeren Feldern offen', () => {
    const before = frameOf([{ kind: 'workspace', view: workspace }])
    const after = advance(before, { type: 'workspace-tab', workspaceId: 'w1', layout: two })
    expect(shown(after)).toEqual([file('a.md'), terminal('s')])
    expect(after.tabs.list).toHaveLength(2)
    const first = after.tabs.list[0]!.view
    expect(contents(first.kind === 'open' ? first.layout : undefined)).toEqual([undefined, undefined])
  })

  it('eine Vorlage im Workspace-Tab nimmt keinen Inhalt aus einem anderen Tab (die gemerkten Tabs: tab-memory)', () => {
    const kept = frameOf([
      { kind: 'workspace', view: workspace },
      { kind: 'kept', view: { kind: 'open', layout: single('p5', file('k.md')) } }
    ])
    const preset = workspaceFrame(kept, split(single('p1', file('k.md')), 'p1', 'right', 'p2', file('a.md')))
    expect(shown(preset)).toEqual([undefined, file('a.md')])
  })

  it('Ersetzen mit einem Inhalt, der in einem anderen Tab steht, ändert nichts', () => {
    const frame = frameOf([
      { kind: 'workspace', view: { kind: 'open', layout: single('p5', undefined) } },
      { kind: 'workspace', view: workspace }
    ])
    expect(advance(frame, { type: 'replace', pane: 'p5', content: file('a.md') }).tabs.list[0]!.view).toBe(
      frame.tabs.list[0]!.view
    )
    expect(shown(advance(frame, { type: 'replace', pane: 'p5', content: file('n.md') }))).toEqual([file('n.md')])
  })

  it('Zurück zu einer Anordnung, deren Inhalt teils in einem anderen Tab steht: Dieses Feld bleibt leer', () => {
    const frame = frameOf(
      [
        { kind: 'workspace', view: { kind: 'open', layout: single('p5', file('x.md')) } },
        { kind: 'workspace', view: workspace }
      ],
      { front: 0 }
    )
    const target: View = { kind: 'open', layout: split(single('p5', file('x.md')), 'p5', 'right', 'p6', file('a.md')) }
    const after = advance(frame, { type: 'restore', view: target })
    expect(frontTab(after.tabs)?.id).toBe(0)
    expect(shown(after)).toEqual([file('x.md'), undefined])
  })

  it('Öffnen einer Shell, die in einem Tab dahinter steht, bringt ihn nach vorn und ihr Feld wird aktiv', () => {
    const withShell = split(two, 'p2', 'right', 'p3', shell('1'))
    const frame = frameOf(
      [
        { kind: 'workspace', view: { kind: 'open', layout: withShell } },
        { kind: 'loose', view: board }
      ],
      { front: 1 }
    )
    const after = advance(frame, { type: 'open', content: shell('1'), edge: 'right' })
    expect(frontTab(after.tabs)?.id).toBe(0)
    expect(arrangementOf(after)?.active).toBe('p3')
    expect(kinds(after)).toEqual(['workspace', 'loose'])
  })
})

describe('wohin Neues kommt (Entscheidung 22)', () => {
  it('„Daneben öffnen“ mit einer Seite vorn: im losen Tab, nicht im Workspace dahinter', () => {
    const after = advance(pageInFront(), { type: 'split', edge: 'right', content: file('c.md') })
    expect(frontTab(after.tabs)?.kind).toBe('loose')
    expect(shown(after)).toEqual([file('c.md')])
    expect(arrangementOf(after)).toBe(two)
  })

  it('„Daneben öffnen“ im losen Tab macht ihn zum Workspace-Tab', () => {
    const loose = frameOf([{ kind: 'loose', view: { kind: 'open', layout: single('p1', file('a.md')) } }])
    const after = advance(loose, { type: 'split', edge: 'right', content: file('b.md') })
    expect(kinds(after)).toEqual(['workspace'])
    expect(shown(after)).toEqual([file('a.md'), file('b.md')])
  })

  it('der Start einer neuen Session mit fester Seite vorn kommt in den losen Tab; die feste bleibt', () => {
    const kept = frameOf([{ kind: 'kept', view: board }])
    const after = advance(kept, { type: 'starting' })
    expect(kinds(after)).toEqual(['kept', 'loose'])
    expect(viewOf(after).kind).toBe('starting')
    expect(after.tabs.list[0]!.view).toBe(board)
  })
})

describe('fester Tab mit Seite (Entscheidung 23)', () => {
  const keptBoard = (): Frame => frameOf([{ kind: 'kept', view: board }])

  it('„◀“ im festen Tab zeigt den Rückweg im losen Tab; der feste Tab bleibt', () => {
    const fromBoard: View = { kind: 'open', layout: single('p1', terminal('t')), via: { kind: 'board', feature: 'f' } }
    const before = frameOf([{ kind: 'kept', view: fromBoard }])
    const after = advance(before, { type: 'leave' })
    expect(kinds(after)).toEqual(['kept', 'loose'])
    expect(after.tabs.list[0]!.view).toBe(fromBoard)
    expect(viewOf(after)).toEqual(board)
  })

  it('Board schließen im festen Tab: Das Ziel kommt in den losen Tab', () => {
    const before = keptBoard()
    const after = advance(before, { type: 'closeBoard' })
    expect(after.tabs.list[0]!.view).toBe(before.tabs.list[0]!.view)
    expect(frontTab(after.tabs)?.kind).toBe('loose')
  })

  it('Zurück im festen Tab bleibt in ihm: Er geht seinen eigenen Verlauf (app-rahmen/96)', () => {
    const kept = frameOf([{ kind: 'kept', view: { kind: 'open', layout: single('p1', file('k.md')) } }])
    const after = advance(kept, { type: 'restore', view: { kind: 'open', layout: single('p2', file('r.md')) } })
    expect(kinds(after)).toEqual(['kept'])
    expect(shown(after)).toEqual([file('r.md')])
    const page = advance(kept, { type: 'restore', view: board })
    expect(kinds(page)).toEqual(['kept'])
    expect(viewOf(page)).toEqual(board)
  })

  it('ein Link öffnet im losen Tab; „In neuem Tab öffnen“ bleibt ein eigener fester Tab', () => {
    const after = advance(keptBoard(), { type: 'open', content: file('t.md'), edge: 'right' })
    expect(kinds(after)).toEqual(['kept', 'loose'])
    expect(shown(after)).toEqual([file('t.md')])
  })
})
