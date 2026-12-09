import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../src/shared/session'
import { useDragStore } from '../../../../../src/renderer/src/stores/drag'
import { useEditingStore } from '../../../../../src/renderer/src/stores/editing'
import { useEntryMenuStore } from '../../../../../src/renderer/src/stores/entry-menu'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import { session as buildSession } from '../../../builders'

/** Jede Session und Datei steht in höchstens einem Feld (app-rahmen/39). */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(),
      onActivateChosen: listen(),
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    app: { onLeaveRequested: listen(), answerLeave: vi.fn(), focusWindow: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

const running = (id: string): Session => buildSession({ id, location: 'background', title: `Titel ${id}` })
const stopped = (id: string): Session => buildSession({ id, location: 'nowhere', title: `Titel ${id}` })

let store: ReturnType<typeof useTerminalsStore>
let mainView: ReturnType<typeof useViewStore>
let editing: ReturnType<typeof useEditingStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let drag: ReturnType<typeof useDragStore>

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  mainView = useViewStore()
  editing = useEditingStore()
  entryMenu = useEntryMenuStore()
  drag = useDragStore()
  store.syncWithSessions([running('a'), running('b'), stopped('e')])
})

/** Die Datei `a.md` links, daneben die Session `a`; das rechte Feld ist aktiv. */
async function arrange(): Promise<void> {
  await store.showFile('a.md')
  store.openSessionBeside('a')
  expect(mainView.panes).toHaveLength(2)
}

describe('Dateien', () => {
  it('eine Datei, die schon in einem Feld steht, wird dort aktiv, statt ein zweites Mal zu öffnen', async () => {
    await arrange()
    expect(mainView.activePane).toBe('p2')
    await store.showFile('a.md')
    expect(mainView.activePane).toBe('p1')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
  })

  it('auch „daneben öffnen“ und der Rand öffnen sie nicht zweimal', async () => {
    await arrange()
    store.showFileBeside('a.md', 'bottom')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.activePane).toBe('p1')
    store.openSessionBeside('b')
    store.showFileAt({ pane: 'root', edge: 'top' }, 'a.md')
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.activePane).toBe('p1')
  })

  it('weder das bestehende Feld zu aktivieren noch ein neues fragt nach Ungespeichertem im aktiven (terminal/35)', async () => {
    await arrange()
    await store.showFile('b.md')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'b.md' })
    editing.register('p3', {
      path: 'b.md', name: 'b.md', isDirty: () => true, canAutoSave: () => true,
      save: vi.fn(() => Promise.resolve(true)), autoSave: vi.fn(() => Promise.resolve(true)), snapshot: () => undefined
    })
    await store.showFile('a.md')
    expect(editing.asking).toBeUndefined()
    expect(mainView.activePane).toBe('p1')
    // Eine andere Datei verlässt kein Feld: Sie bekommt ein neues, die geänderte bleibt.
    mainView.activate('p3')
    await store.showFile('c.md')
    expect(editing.asking).toBeUndefined()
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'b.md' })
    expect(mainView.active?.content).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.panes).toHaveLength(4)
  })

  it('sonst bekommt die Datei ein neues Feld neben dem aktiven, das aktiv wird; die Session bleibt (terminal/35)', async () => {
    await arrange()
    await store.showFile('c.md')
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1', 'p2', 'p3'])
    expect(mainView.activePane).toBe('p3')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
  })

  it('ein leeres aktives Feld nimmt die Datei auf, statt ein weiteres anzulegen (terminal/35)', async () => {
    await arrange()
    mainView.dispatch({ type: 'split', edge: 'bottom' })
    expect(mainView.panes).toHaveLength(3)
    await store.showFile('c.md')
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.contentOf('p3')).toEqual({ kind: 'file', path: 'c.md' })
    expect(mainView.activePane).toBe('p3')
  })

  it('ohne Anordnung öffnet die Datei im Vollbild (terminal/35)', async () => {
    await store.showFile('c.md')
    expect(mainView.panes).toEqual([{ kind: 'pane', id: 'p1', content: { kind: 'file', path: 'c.md' } }])
  })

  it('ist das aktive Feld zu schmal für zwei, kommt das neue Feld darunter, auch wenn es dort eng wird (terminal/35)', async () => {
    await arrange()
    mainView.measured({ width: 900, height: 300 })
    await store.showFile('c.md')
    // p2 ist 450 breit: kein Platz für zwei Felder von 240 nebeneinander.
    expect(mainView.layout!.root).toMatchObject({ direction: 'row', children: [{ id: 'p1' }, { direction: 'column', children: [{ id: 'p2' }, { id: 'p3' }] }] })
    expect(mainView.activePane).toBe('p3')
  })

  it('der Explorer meldet im Menü, welche Datei schon in einem Feld steht', async () => {
    await arrange()
    expect(mainView.filesInPanes.has('a.md')).toBe(true)
    expect(mainView.filesInPanes.has('c.md')).toBe(false)
    entryMenu.follow()
    entryMenu.showEntryMenu('a.md', '@a.md', true, { inPane: true })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'a.md', inPane: true }))
    // „Feld aktivieren“ macht das Feld aktiv.
    ;(api.explorer.onActivateChosen.mock.calls.at(-1)![0] as (path: string) => void)('a.md')
    expect(mainView.activePane).toBe('p1')
    entryMenu.showEntryMenu('c.md', '@c.md', true)
    expect(api.explorer.showMenu.mock.calls.at(-1)![0]).not.toHaveProperty('inPane')
  })
})

describe('Sessions', () => {
  it('eine Session, die schon in einem Feld steht, wird dort aktiv', async () => {
    await arrange()
    mainView.activate('p1')
    await store.open('a')
    expect(mainView.activePane).toBe('p2')
    expect(mainView.panes).toHaveLength(2)
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
  })

  it('die Leseansicht bekommt ein neues Feld rechts neben dem aktiven; die anderen bleiben (terminal/35)', async () => {
    await arrange()
    mainView.activate('p1')
    await store.openSession(stopped('e'))
    // Lesereihenfolge: die Datei, die neue Leseansicht rechts von ihr, dann die Session a.
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' }, { kind: 'session', id: 'e', reading: true }, { kind: 'session', id: 'a', reading: false }
    ])
    expect(mainView.active?.content).toEqual({ kind: 'session', id: 'e', reading: true })
  })

  it('ein Klick auf eine Kachel, deren Session in keinem Feld steht, öffnet ein neues Feld (terminal/35)', async () => {
    await arrange()
    await store.open('b')
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.activePane).toBe('p3')
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'b', reading: false })
    expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'a' })
  })

  it('aus dem Raster bekommt die behaltene Anordnung das neue Feld (terminal/35)', async () => {
    await arrange()
    await store.back()
    expect(mainView.layout).toBeUndefined()
    store.show('b')
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' }, { kind: 'session', id: 'a', reading: false }, { kind: 'session', id: 'b', reading: false }
    ])
    expect(mainView.active?.content).toEqual({ kind: 'session', id: 'b', reading: false })
  })

  it('ein leeres aktives Feld nimmt die Session auf (terminal/35)', async () => {
    await arrange()
    mainView.dispatch({ type: 'split', edge: 'right' })
    await store.openSession(stopped('e'))
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.contentOf('p3')).toEqual({ kind: 'session', id: 'e', reading: true })
  })

  it('eine Leseansicht, die schon im Feld steht, wird aktiv', async () => {
    await arrange()
    await store.openSession(stopped('e'))
    mainView.activate('p1')
    await store.openSession(stopped('e'))
    expect(mainView.activePane).toBe('p3')
    expect(mainView.panes).toHaveLength(3)
  })

  it('der Baum weiß, welche Sessions in einem Feld stehen', async () => {
    await arrange()
    expect([...mainView.sessionsInPanes]).toEqual(['a'])
  })

  it('der Klick auf eine Kachel im Raster bleibt beim Vollbild', () => {
    store.show('a')
    expect(mainView.panes).toHaveLength(1)
    expect(mainView.activeTerminal).toBe('a')
  })

  it('eine freie Session aus dem Baum lässt sich an eine Randzone ziehen; eine im Feld teilt nichts', async () => {
    vi.useFakeTimers()
    try {
      await store.showFile('a.md')
      drag.treeSessionDragStarted()
      vi.advanceTimersByTime(1)
      expect(drag.zonesShown).toBe(true)
      drag.dropAtEdge({ pane: 'p1', edge: 'right' }, { sessionId: 'b' })
      expect(mainView.panes).toHaveLength(2)
      expect(mainView.contentOf('p2')).toMatchObject({ kind: 'session', id: 'b' })
      // Dieselbe Session noch einmal: Ihr Feld wird aktiv, es entsteht kein zweites.
      mainView.activate('p1')
      drag.treeSessionDragStarted()
      vi.advanceTimersByTime(1)
      drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { sessionId: 'b' })
      expect(mainView.panes).toHaveLength(2)
      expect(mainView.activePane).toBe('p2')
      expect(drag.dragging).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
