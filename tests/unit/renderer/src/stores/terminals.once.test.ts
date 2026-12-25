import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { Session } from '@src/shared/session'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { session as buildSession } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

// Jede Session und Datei steht in höchstens einem Feld (app-rahmen/39).

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

const running = (id: string): Session => buildSession({ id, location: 'background', title: `Titel ${id}` })
const stopped = (id: string): Session => buildSession({ id, location: 'nowhere', title: `Titel ${id}` })

let store: ReturnType<typeof useTerminalsStore>
let sessionPanes: ReturnType<typeof useSessionPanesStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewOpen: ReturnType<typeof useViewOpenStore>
let mainViewPanes: ReturnType<typeof useViewPanesStore>
let mainViewTabs: ReturnType<typeof useViewTabsStore>
let editing: ReturnType<typeof useEditingStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let drag: ReturnType<typeof useDragStore>

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  sessionPanes = useSessionPanesStore()
  mainView = useViewStore()
  mainViewOpen = useViewOpenStore()
  mainViewPanes = useViewPanesStore()
  mainViewTabs = useViewTabsStore()
  editing = useEditingStore()
  entryMenu = useEntryMenuStore()
  drag = useDragStore()
  store.syncWithSessions([running('a'), running('b'), stopped('e')])
})

/** Die Datei `a.md` links, daneben die Session `a`; das rechte Feld ist aktiv. */
async function arrange(): Promise<void> {
  await mainViewOpen.showFile('a.md')
  sessionPanes.openSessionBeside(sid('a'))
  expect(mainView.panes).toHaveLength(2)
}

describe('Dateien', () => {
  it('eine Datei, die schon in einem Feld steht, wird dort aktiv, statt ein zweites Mal zu öffnen', async () => {
    await arrange()
    expect(mainView.activePane).toBe('p2')
    await mainViewOpen.showFile('a.md')
    expect(mainView.activePane).toBe('p1')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
  })

  it('auch „daneben öffnen“ und der Rand öffnen sie nicht zweimal', async () => {
    await arrange()
    mainViewOpen.showFileBeside('a.md', 'bottom')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.activePane).toBe('p1')
    sessionPanes.openSessionBeside(sid('b'))
    mainViewOpen.showFileAt({ pane: 'root', edge: 'top' }, 'a.md')
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.activePane).toBe('p1')
  })

  it('weder das bestehende Feld zu aktivieren noch ein neues fragt nach Ungespeichertem im aktiven (terminal/35)', async () => {
    await arrange()
    await mainViewOpen.showFile('b.md')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'b.md' })
    editing.register('p3', {
      path: 'b.md',
      name: 'b.md',
      isDirty: () => true,
      canAutoSave: () => true,
      save: vi.fn(() => Promise.resolve(true)),
      autoSave: vi.fn(() => Promise.resolve(true)),
      snapshot: () => undefined
    })
    await mainViewOpen.showFile('a.md')
    expect(editing.asking).toBeUndefined()
    expect(mainView.activePane).toBe('p1')
    // Eine andere Datei verlässt kein Feld: Sie bekommt ein neues, die geänderte bleibt.
    mainViewPanes.activate('p3')
    await mainViewOpen.showFile('c.md')
    expect(editing.asking).toBeUndefined()
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'b.md' })
    expect(mainView.active?.content).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.panes).toHaveLength(4)
  })

  it('sonst bekommt die Datei ein neues Feld neben dem aktiven, das aktiv wird; die Session bleibt (terminal/35)', async () => {
    await arrange()
    await mainViewOpen.showFile('c.md')
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1', 'p2', 'p3'])
    expect(mainView.activePane).toBe('p3')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
  })

  it('ein leeres aktives Feld nimmt die Datei auf, statt ein weiteres anzulegen (terminal/35)', async () => {
    await arrange()
    void mainView.navigate({ type: 'split', edge: 'bottom' })
    expect(mainView.panes).toHaveLength(3)
    await mainViewOpen.showFile('c.md')
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.activePane).toBe('p3')
  })

  it('ohne Anordnung öffnet die Datei im Vollbild (terminal/35)', async () => {
    await mainViewOpen.showFile('c.md')
    expect(mainView.panes).toEqual([{ kind: 'pane', id: 'p1', content: { kind: 'file', path: 'c.md' } }])
  })

  it('ist das aktive Feld zu schmal für zwei, kommt das neue Feld darunter, auch wenn es dort eng wird (terminal/35)', async () => {
    await arrange()
    mainViewPanes.measured({ width: 900, height: 300 })
    await mainViewOpen.showFile('c.md')
    // p2 ist 450 breit: kein Platz für zwei Felder von 240 nebeneinander.
    expect(mainView.layout!.root).toMatchObject({
      direction: 'row',
      children: [{ id: 'p1' }, { direction: 'column', children: [{ id: 'p2' }, { id: 'p3' }] }]
    })
    expect(mainView.activePane).toBe('p3')
  })

  it('der Explorer meldet im Menü, welche Datei schon in einem Feld steht', async () => {
    await arrange()
    expect(mainViewTabs.filesInPanes.has('a.md')).toBe(true)
    expect(mainViewTabs.filesInPanes.has('c.md')).toBe(false)
    entryMenu.follow()
    entryMenu.showEntryMenu('a.md', '@a.md', true, { inPane: true })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'a.md', inPane: true }))
    // „Feld aktivieren“ macht das Feld aktiv.
    api.emit('explorer.activateChosen', 'a.md')
    expect(mainView.activePane).toBe('p1')
    entryMenu.showEntryMenu('c.md', '@c.md', true)
    expect(api.explorer.showMenu.mock.calls.at(-1)![0]).not.toHaveProperty('inPane')
  })
})

describe('Sessions', () => {
  it('eine Session, die schon in einem Feld steht, wird dort aktiv', async () => {
    await arrange()
    mainViewPanes.activate('p1')
    await sessionPanes.open(sid('a'))
    expect(mainView.activePane).toBe('p2')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
  })

  it('die Leseansicht bekommt ein neues Feld rechts neben dem aktiven; die anderen bleiben (terminal/35)', async () => {
    await arrange()
    mainViewPanes.activate('p1')
    await sessionPanes.openSession(stopped('e'))
    // Lesereihenfolge: die Datei, die neue Leseansicht rechts von ihr, dann die Session a.
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'session', id: 'e', reading: true },
      { kind: 'session', id: 'a', reading: false }
    ])
    expect(mainView.active?.content).toEqual({ kind: 'session', id: 'e', reading: true })
  })

  it('ein Klick auf eine Kachel, deren Session in keinem Feld steht, öffnet ein neues Feld (terminal/35)', async () => {
    await arrange()
    await sessionPanes.open(sid('b'))
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.activePane).toBe('p3')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'b', reading: false })
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
  })

  it('aus dem Raster kommt die Session in den losen Tab; der Workspace-Tab dahinter bleibt, wie er ist (app-rahmen/92)', async () => {
    await arrange()
    await sessionPanes.back()
    expect(mainView.layout).toBeUndefined()
    store.show(sid('b'))
    expect(mainViewTabs.frontTab?.kind).toBe('loose')
    expect(mainView.panes.map(({ content }) => content)).toEqual([{ kind: 'session', id: 'b', reading: false }])
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'session', id: 'a', reading: false }
    ])
  })

  it('ein leeres aktives Feld nimmt die Session auf (terminal/35)', async () => {
    await arrange()
    void mainView.navigate({ type: 'split', edge: 'right' })
    await sessionPanes.openSession(stopped('e'))
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'e', reading: true })
  })

  it('eine Leseansicht, die schon im Feld steht, wird aktiv', async () => {
    await arrange()
    await sessionPanes.openSession(stopped('e'))
    mainViewPanes.activate('p1')
    await sessionPanes.openSession(stopped('e'))
    expect(mainView.activePane).toBe('p3')
    expect(mainView.panes).toHaveLength(3)
  })

  it('der Baum weiß, welche Sessions in einem Feld stehen', async () => {
    await arrange()
    expect([...useViewTabsStore().sessionsInPanes]).toEqual(['a'])
  })

  it('der Klick auf eine Kachel im Raster bleibt beim Vollbild', () => {
    store.show(sid('a'))
    expect(mainView.panes).toHaveLength(1)
    expect(mainView.activeTerminal).toBe('a')
  })

  it('eine freie Session aus dem Baum lässt sich an eine Randzone ziehen; eine im Feld teilt nichts', async () => {
    vi.useFakeTimers()
    try {
      await mainViewOpen.showFile('a.md')
      drag.contentDragStarted()
      vi.advanceTimersByTime(1)
      expect(drag.zonesShown).toBe(true)
      drag.dropAtEdge({ pane: 'p1', edge: 'right' }, { sessionId: sid('b') })
      expect(mainView.panes).toHaveLength(2)
      expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'b' })
      // Dieselbe Session noch einmal: Ihr Feld wird aktiv, es entsteht kein zweites.
      mainViewPanes.activate('p1')
      drag.contentDragStarted()
      vi.advanceTimersByTime(1)
      drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { sessionId: sid('b') })
      expect(mainView.panes).toHaveLength(2)
      expect(mainView.activePane).toBe('p2')
      expect(drag.dragging).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Native Session', () => {
  it('zeigt auf Wunsch des Hauptprozesses den Chat, ohne ein Terminal anzulegen (workflows/82)', async () => {
    store.syncWithSessions([buildSession({ id: 'n', kind: 'native', location: 'nowhere' })])
    store.follow()
    api.emit('terminal.show', sid('n'))
    await vi.waitFor(() => expect(mainView.contentOf(mainView.activePane)).toMatchObject({ id: 'n', reading: true }))
    api.emit('terminal.show', sid('n'))
    await Promise.resolve()
    expect(mainView.contentOf(mainView.activePane)).toMatchObject({ id: 'n', reading: true })
    expect(store.openIds).not.toContain('n')
  })
})
