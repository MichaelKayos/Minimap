/** Nach dem Neustart zeigen die Tabs, was sie zeigten, auch nach einem Umzug (app-rahmen/94, 95). */
import { describe, expect, it } from 'vitest'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import { rememberedTabs } from '@src/shared/contract/stored-tabs'
import { withDisplacedBack } from '@src/renderer/src/frame/displaced'
import { panes, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { toStored, type Resolve } from '@src/renderer/src/frame/layout-memory'
import { initialTabs, withHomesMovedTo, type Tab } from '@src/renderer/src/frame/tabs'
import { toStoredTabs, withRememberedTabs, type RememberedFacts } from '@src/renderer/src/frame/tab-memory'
import type { Frame } from '@src/renderer/src/frame/main-view'
import { frameOf } from '../../../builders'

const compact = '00000000-0000-4000-8000-000000000001'
const wide = '00000000-0000-4000-8000-000000000002'
const file = (path: string): Content => ({ kind: 'file', path })
const shell: Content = { kind: 'shell', shell: 's' }

const durable = (layout: Layout): Layout => ({ ...layout, durable: true })
const compactLayout = durable(split(single('p1', file('f.md')), 'p1', 'right', 'p2', shell))
const wideLayout = durable(
  split(split(single('p3', file('f.md')), 'p3', 'right', 'p4', shell), 'p4', 'right', 'p5', file('breit.md'))
)
const library: Record<string, StoredLayout> = {
  [compact]: toStored(compactLayout, true)!,
  [wide]: toStored(wideLayout, true)!
}
const keep: Resolve = (content) => content
const facts: RememberedFacts = {
  resolve: keep,
  saved: (id) => (library[id] ? { layout: library[id], resolve: keep } : undefined)
}
const contents = (tab: Tab | undefined) =>
  tab?.view.kind === 'open' ? panes(tab.view.layout).map(({ content }) => content) : []

/** „Review kompakt“ links, dann öffnet „Review breit“ rechts mit denselben Inhalten: Sie ziehen um. */
function movedOver(): Frame {
  const before = frameOf([{ kind: 'workspace', view: { kind: 'open', layout: compactLayout }, workspaceId: compact }])
  const tabs = withHomesMovedTo(before.tabs, wideLayout)
  return {
    tabs: {
      ...tabs,
      list: [...tabs.list, { id: 1, kind: 'workspace', view: { kind: 'open', layout: wideLayout }, workspaceId: wide }],
      front: 1,
      workspace: 1,
      next: 2
    },
    paneCount: 5
  }
}

describe('gemerkte gespeicherte Workspace-Tabs nach einem Umzug', () => {
  it('nach dem Neustart steht der Inhalt im Tab, in dem er war; der linke behält ihn für die Bibliothek', () => {
    const stored = rememberedTabs(JSON.parse(JSON.stringify(toStoredTabs(movedOver().tabs))))!.tabs
    const { frame } = withRememberedTabs({ tabs: initialTabs(), paneCount: 0 }, stored, facts)
    const [left, right] = frame.tabs.list
    expect(left!.workspaceId).toBe(compact)
    expect(contents(left)).toEqual([undefined, undefined])
    expect(contents(right)).toEqual([file('f.md'), shell, file('breit.md')])
    expect(frame.tabs.front).toBe(right!.id)
    // Was die Bibliothek für den linken merkt, bleibt seine Anordnung mit f und s.
    const layout = left!.view.kind === 'open' ? left!.view.layout : undefined
    expect(toStored(withDisplacedBack(layout!, left!.displaced), true)).toEqual(library[compact])
  })

  it('eine kaputte gemerkte Anordnung fällt auf die der Bibliothek zurück', () => {
    const stored = {
      version: 2,
      tabs: [{ kind: 'saved', workspace: compact, layout: { root: { kind: 'nichts' }, active: 0 } }],
      front: 0
    }
    const read = rememberedTabs(stored)!.tabs
    expect(read.tabs).toEqual([{ kind: 'saved', workspace: compact }])
    const { frame } = withRememberedTabs({ tabs: initialTabs(), paneCount: 0 }, read, facts)
    expect(contents(frame.tabs.list[0])).toEqual([file('f.md'), shell])
  })
})
