/** Die Tabs merken und nach dem Neustart wiederherstellen (app-rahmen/95, Plan `tabs.md`, Entscheidungen 7 und 17). */
import { describe, expect, it } from 'vitest'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import * as v from 'valibot'
import { MAX_STORED_PANES } from '@src/shared/contract/stored-layout'
import { rememberedTabs, storedTabs, type StoredTabs } from '@src/shared/contract/stored-tabs'
import { panes, single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import { resolveWith, type Resolve } from '@src/renderer/src/frame/layout-memory'
import { initialTabs } from '@src/renderer/src/frame/tabs'
import {
  restoredPage,
  toStoredTabs,
  withRememberedTabs,
  type RememberedFacts
} from '@src/renderer/src/frame/tab-memory'
import type { Frame } from '@src/renderer/src/frame/main-view'
import type { View } from '@src/renderer/src/frame/view-history'
import { frameOf, session } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const shell = (id: string): Content => ({ kind: 'shell', shell: id })
const saved = '8f0d2c64-3b7e-4c1a-9a55-2f6c1e0b7d11'

const twoPanes = (): Layout => {
  const layout = split(single('p1', file('a.md')), 'p1', 'right', 'p2', terminal('s'))
  return { ...layout, active: 'p2' }
}
const contents = (layout: Layout | undefined): (Content | undefined)[] =>
  layout ? panes(layout).map(({ content }) => content) : []
const layoutOfTab = (frame: Frame, at: number): Layout | undefined => {
  const view = frame.tabs.list[at]?.view
  return view?.kind === 'open' ? view.layout : undefined
}
const fresh = (): Frame => ({ tabs: initialTabs(), paneCount: 0 })

/** Drei Tabs: das Board im losen Tab, vorn ein unbenannter Workspace mit zwei Feldern, ein gespeicherter Workspace. */
function threeTabs(): Frame {
  const frame = frameOf(
    [
      { kind: 'loose', view: { kind: 'board', feature: 'app-rahmen' } },
      { kind: 'workspace', view: { kind: 'open', layout: twoPanes() } },
      {
        kind: 'workspace',
        view: { kind: 'open', layout: { ...single('p3', file('s.md')), durable: true } },
        workspaceId: saved
      }
    ],
    { front: 1 }
  )
  return {
    ...frame,
    tabs: { ...frame.tabs, list: frame.tabs.list.map((tab, at) => (at === 1 ? { ...tab, number: 2 } : tab)) }
  }
}

const savedLayout: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'column',
    children: [{ kind: 'pane', content: { kind: 'file', path: 's.md' } }, { kind: 'pane' }],
    shares: [50, 50]
  },
  active: 1,
  durable: true
}
const keep: Resolve = (content) => content
const facts = (
  resolve: Resolve = keep,
  library: Record<string, StoredLayout> = { [saved]: savedLayout }
): RememberedFacts => ({
  resolve,
  saved: (id) => (library[id] ? { layout: library[id], resolve } : undefined)
})

describe('toStoredTabs', () => {
  it('merkt Reihenfolge, vorderen und zuletzt benutzten Tab, Art, Anordnung mit aktivem Feld und Teilern, Zahl', () => {
    expect(toStoredTabs(threeTabs().tabs)).toEqual({
      version: 2,
      tabs: [
        { kind: 'loose', view: { kind: 'page', page: { kind: 'board', feature: 'app-rahmen' } } },
        {
          kind: 'workspace',
          number: 2,
          layout: {
            root: {
              kind: 'split',
              direction: 'row',
              children: [
                { kind: 'pane', content: file('a.md') },
                { kind: 'pane', content: terminal('s') }
              ],
              shares: [50, 50]
            },
            active: 1
          }
        },
        // Ein gespeicherter Workspace-Tab verweist auf die Bibliothek und merkt daneben, was er zeigte (app-rahmen/94).
        {
          kind: 'saved',
          workspace: saved,
          layout: { root: { kind: 'pane', content: file('s.md') }, active: 0, durable: true }
        }
      ],
      front: 1,
      workspace: 1
    })
  })

  it('ein unbenannter Workspace-Tab behält leere Felder; ein neues Fenster gibt nichts zu merken', () => {
    const empty = frameOf([{ kind: 'workspace', view: { kind: 'open', layout: single('p1', undefined) } }])
    expect(toStoredTabs(empty.tabs)?.tabs).toEqual([
      { kind: 'workspace', layout: { root: { kind: 'pane' }, active: 0 } }
    ])
    expect(toStoredTabs(initialTabs())).toBeNull()
  })

  it('ein Tab mit nichts Merkbarem fällt weg, der vordere rückt auf seinen rechten Nachbarn', () => {
    const frame = frameOf(
      [
        { kind: 'kept', view: { kind: 'archive' } },
        { kind: 'loose', view: { kind: 'starting' } },
        { kind: 'kept', view: { kind: 'open', layout: single('p1', file('k.md')) } }
      ],
      { front: 1 }
    )
    const stored = toStoredTabs(frame.tabs)
    expect(stored?.tabs.map(({ kind }) => kind)).toEqual(['kept', 'kept'])
    expect(stored?.front).toBe(1)
  })

  it('schneidet 300 Tabs auf die Grenzen des Vertrags, statt den ganzen Eintrag zu verlieren', () => {
    const many = Array.from({ length: 300 }, (_, at) => ({
      kind: 'workspace' as const,
      view: { kind: 'open' as const, layout: single(`p${at}`, file(`f${at}.md`)) }
    }))
    const frame = frameOf(many, { front: 299 })
    const numbered = {
      ...frame.tabs,
      list: frame.tabs.list.map((tab, at) => (at > 0 ? { ...tab, number: at + 1 } : tab))
    }
    const stored = toStoredTabs(numbered)
    expect(v.safeParse(storedTabs, stored).success).toBe(true)
    expect(stored?.tabs).toHaveLength(MAX_STORED_PANES)
    // Der vordere Tab fiel hinten weg: Der linke Nachbar steht vorn.
    expect(stored?.front).toBe(MAX_STORED_PANES - 1)
    expect(stored?.tabs.at(-1)).toEqual({ kind: 'workspace', layout: expect.anything(), number: 256 })
    // Eine Zahl über der Grenze merkt der Vertrag nicht; der Tab bleibt ohne sie.
    const high = { ...frame.tabs, list: [{ ...frame.tabs.list[0]!, number: 300 }], front: 0 }
    expect(toStoredTabs(high)?.tabs).toEqual([{ kind: 'workspace', layout: expect.anything() }])
  })
})

describe('withRememberedTabs', () => {
  it('stellt dieselben Tabs her: Reihenfolge, vorderer, Anordnung, aktives Feld, Teiler, Zahl, gespeicherter Workspace', () => {
    const stored = toStoredTabs(threeTabs().tabs)!
    const { frame, dropped } = withRememberedTabs(fresh(), stored, facts())
    expect(dropped).toBe(false)
    expect(frame.tabs.list.map(({ kind, workspaceId, number }) => [kind, workspaceId, number])).toEqual([
      ['loose', undefined, undefined],
      ['workspace', undefined, 2],
      ['workspace', saved, undefined]
    ])
    expect(frame.tabs.list[0]!.view).toEqual({ kind: 'board', feature: 'app-rahmen' })
    expect(frame.tabs.front).toBe(frame.tabs.list[1]!.id)
    expect(frame.tabs.workspace).toBe(frame.tabs.list[1]!.id)
    const front = layoutOfTab(frame, 1)!
    expect(contents(front)).toEqual([file('a.md'), terminal('s')])
    expect(front.active).toBe(panes(front)[1]!.id)
    expect(toStoredTabs(frame.tabs)).toEqual(stored)
    // Der gespeicherte Workspace zeigt, was er zeigte (app-rahmen/94), nicht die Anordnung der Bibliothek.
    expect(contents(layoutOfTab(frame, 2))).toEqual([file('s.md')])
    expect(frame.paneCount).toBe(3)
  })

  it('startet nichts: Eine beendete Session steht als Leseansicht, eine Shell nach dem Neustart nicht mehr', () => {
    const layout: StoredLayout = {
      root: {
        kind: 'split',
        direction: 'row',
        children: [
          { kind: 'pane', content: terminal('s') as never },
          { kind: 'pane', content: shell('2') as never }
        ],
        shares: [50, 50]
      },
      active: 1
    }
    const stored: StoredTabs = { version: 2, tabs: [{ kind: 'workspace', layout }], front: 0 }
    const ended = resolveWith([session({ id: 's', location: 'nowhere', status: 'ended' })], () => true)
    const { frame, dropped } = withRememberedTabs(fresh(), stored, facts(ended))
    expect(contents(layoutOfTab(frame, 0))).toEqual([{ kind: 'session', id: 's', reading: true }])
    expect(dropped).toBe(true)
  })

  it('was fehlt, fällt weg; ein Tab, dem nichts bleibt, mit ihm; ein leer angelegter bleibt; vorn rückt der rechte Nachbar', () => {
    const gone = resolveWith([], () => true, { missing: new Set(['weg.md']) })
    const stored: StoredTabs = {
      version: 2,
      tabs: [
        {
          kind: 'kept',
          view: { kind: 'layout', layout: { root: { kind: 'pane', content: file('da.md') as never }, active: 0 } }
        },
        {
          kind: 'workspace',
          layout: { root: { kind: 'pane', content: file('weg.md') as never }, active: 0 },
          number: 1
        },
        { kind: 'workspace', layout: { root: { kind: 'pane' }, active: 0 } },
        {
          kind: 'kept',
          view: {
            kind: 'layout',
            layout: { root: { kind: 'pane', content: terminal('unbekannt') as never }, active: 0 }
          }
        },
        { kind: 'saved', workspace: '00000000-0000-4000-8000-000000000000' },
        { kind: 'kept', view: { kind: 'page', page: { kind: 'gibt-es-nicht' } } }
      ],
      front: 1
    }
    const { frame, dropped } = withRememberedTabs(fresh(), stored, facts(gone))
    expect(dropped).toBe(true)
    expect(frame.tabs.list.map(({ view }) => contents(view.kind === 'open' ? view.layout : undefined))).toEqual([
      [file('da.md')],
      [undefined]
    ])
    expect(frame.tabs.front).toBe(frame.tabs.list[1]!.id)
  })

  it('ein gespeicherter Workspace-Tab ohne gemerkte Anordnung (ältere Fassung) kommt aus der Bibliothek', () => {
    const stored: StoredTabs = { version: 2, tabs: [{ kind: 'saved', workspace: saved }], front: 0 }
    const { frame } = withRememberedTabs(fresh(), stored, facts())
    expect(contents(layoutOfTab(frame, 0))).toEqual([file('s.md'), undefined])
    expect(frame.tabs.list[0]!.displaced).toBeUndefined()
  })

  it('bleibt nichts, bleibt das Fenster, wie es ist', () => {
    const start = fresh()
    const stored: StoredTabs = { version: 2, tabs: [{ kind: 'saved', workspace: saved }], front: 0 }
    expect(withRememberedTabs(start, stored, facts(keep, {}))).toEqual({ frame: start, dropped: true })
  })

  it('hat der Nutzer schon etwas geöffnet, bleibt es vorn; die gemerkten Tabs kommen dahinter, ohne seinen Inhalt', () => {
    const open = frameOf([{ kind: 'loose', view: { kind: 'open', layout: single('p1', file('a.md')) } }])
    const stored = toStoredTabs(threeTabs().tabs)!
    const { frame } = withRememberedTabs(open, stored, facts())
    // Der lose Tab des Nutzers bleibt; der gemerkte lose fällt weg, denn es gibt höchstens einen.
    expect(frame.tabs.list.map(({ kind }) => kind)).toEqual(['loose', 'workspace', 'workspace'])
    expect(frame.tabs.front).toBe(0)
    // Ein Inhalt hat ein Zuhause: a.md bleibt im Tab des Nutzers, ihr gemerktes Feld steht leer.
    expect(contents(layoutOfTab(frame, 1))).toEqual([undefined, terminal('s')])
  })
})

describe('restoredPage', () => {
  it('behält Ansicht und Seite eines Releases über das Gemerkte hinweg (releases/04)', () => {
    const view: View = { kind: 'features', releases: 'closed', release: '0.1.0.md' }
    const stored = toStoredTabs(frameOf([{ kind: 'loose', view }]).tabs)
    const tab = rememberedTabs(JSON.parse(JSON.stringify(stored)))?.tabs.tabs[0]
    expect(tab?.kind === 'loose' && tab.view.kind === 'page' && restoredPage(tab.view.page)).toEqual(view)
  })

  it('liest bekannte Seiten mit ihren Angaben und verwirft unbekannte', () => {
    const pages: View[] = [
      { kind: 'grid' },
      { kind: 'archive' },
      { kind: 'worktree', path: null },
      { kind: 'review', path: 'docs/a.md' },
      { kind: 'costs', scope: { kind: 'ticket', id: 't' } },
      { kind: 'workflows', run: 'r1' },
      { kind: 'workContext', id: 'w' },
      { kind: 'features', epic: 'e' },
      { kind: 'features', releases: 'closed' },
      { kind: 'features', releases: 'open', release: '0.1.0.md' },
      { kind: 'board', feature: 'f', epic: 'e' }
    ]
    for (const page of pages) expect(restoredPage(page as never)).toEqual(page)
    expect(restoredPage({ kind: 'board' })).toBeUndefined()
    expect(restoredPage({ kind: 'review' })).toBeUndefined()
    expect(restoredPage({ kind: 'nicht-da' })).toBeUndefined()
  })
})
