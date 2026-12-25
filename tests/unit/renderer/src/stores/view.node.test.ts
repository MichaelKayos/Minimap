import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content, Layout } from '@src/renderer/src/frame/layout'
import { toStored } from '@src/renderer/src/frame/layout-memory'
import type { ViewEvent } from '@src/renderer/src/frame/view-reducer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
const session = (id: string, reading = false): Content => ({ kind: 'session', id: sid(id), reading })
const sharesOf = (layout: Layout | undefined): number[] | undefined =>
  layout?.root.kind === 'split' ? layout.root.shares : undefined
const ids = (): string[] => view.panes.map(({ id }) => id)

let view: ReturnType<typeof useViewStore>
let viewPanes: ReturnType<typeof useViewPanesStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewPanes = useViewPanesStore()
  viewTabs = useViewTabsStore()
  viewOpen = useViewOpenStore()
  void view.navigate({ type: 'show', content: file('a.md') })
})

describe('Randzonen beim Ziehen (app-rahmen/38)', () => {
  it('die Vorschau ändert die Anordnung nicht, nur das Ziel', () => {
    const before = view.view
    viewPanes.hover({ pane: 'p1', edge: 'bottom' })
    expect(viewPanes.hovering).toEqual({ pane: 'p1', edge: 'bottom' })
    expect(view.view).toBe(before)
    viewPanes.hover({ pane: 'root', edge: 'left' })
    expect(viewPanes.hovering).toEqual({ pane: 'root', edge: 'left' })
    viewPanes.hover(undefined)
    expect(viewPanes.hovering).toBeUndefined()
    expect(view.view).toBe(before)
  })

  it('öffnet die Datei beim Loslassen im neuen Feld, aktiv; auch wenn schon geteilt ist', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('docs/b.md') })
    expect(view.view).toEqual(openView(file('a.md'), { side: 'right', content: file('docs/b.md') }))
    expect(view.activePane).toBe('p2')
    expect(view.activeFile).toBe('docs/b.md')
    expect(view.isSplit).toBe(true)
    void view.navigate({ type: 'split', edge: 'bottom', pane: 'p1', content: file('c.md') })
    expect(ids()).toEqual(['p1', 'p3', 'p2'])
    expect(view.activePane).toBe('p3')
    void view.navigate({ type: 'splitRoot', edge: 'top', content: file('d.md') })
    expect(view.layout?.root).toMatchObject({ direction: 'column' })
    expect(view.panes).toHaveLength(4)
    expect(view.activeFile).toBe('d.md')
  })
})

describe('Sessions in Feldern', () => {
  it('Terminal, Leseansicht und der Inhalt eines Feldes', () => {
    void view.navigate({ type: 'split', edge: 'left', content: session('s1') })
    expect(view.terminalIds).toEqual(['s1'])
    expect(viewTabs.paneOfTerminal(sid('s1'))).toBe('p2')
    expect(viewTabs.paneOfSession(sid('s1'))).toBe('p2')
    void view.navigate({ type: 'replace', pane: 'p2', content: session('s1', true) })
    expect(view.terminalIds).toEqual([])
    expect(viewTabs.paneOfTerminal(sid('s1'))).toBeUndefined()
    expect(viewTabs.paneOfSession(sid('s1'))).toBe('p2')
    expect(view.contentOf('p2')).toEqual(session('s1', true))
    expect(view.contentOf(undefined)).toBeUndefined()
  })

  it('gibt die Tastatur nur dem Terminal des aktiven Feldes', () => {
    void view.navigate({ type: 'show', content: session('a') })
    expect(view.hasKeys(sid('a'))).toBe(true)
    void view.navigate({ type: 'split', edge: 'right', content: session('b') })
    expect(view.hasKeys(sid('a'))).toBe(false)
    expect(view.hasKeys(sid('b'))).toBe(true)
    viewPanes.activate('p1')
    expect(view.hasKeys(sid('a'))).toBe(true)
    expect(view.activePane).toBe('p1')
    expect(view.activeTerminal).toBe('a')
    viewPanes.activate(undefined)
    expect(view.activePane).toBe('p1')
  })
})

describe('Teiler verschieben', () => {
  beforeEach(() => void view.navigate({ type: 'split', edge: 'right', content: file('b.md') }))
  const none = (): number => 0

  it('beginnt jede Teilung bei 50/50 und verschiebt stufenlos', () => {
    expect(sharesOf(view.layout)).toEqual([50, 50])
    viewPanes.moveDivider([], 0, 30, none)
    expect(sharesOf(view.layout)).toEqual([30, 70])
    viewPanes.moveDivider([], 0, 72.5, none)
    expect(sharesOf(view.layout)).toEqual([72.5, 27.5])
  })

  it('stoppt an der Mindestgröße, die der Teiler je Kind angibt', () => {
    viewPanes.moveDivider([], 0, 3, () => 24)
    expect(sharesOf(view.layout)).toEqual([24, 76])
    viewPanes.moveDivider([], 0, 99, () => 24)
    expect(sharesOf(view.layout)).toEqual([76, 24])
  })

  it('übernimmt vor dem Ziehen die gezeichneten Anteile', () => {
    viewPanes.takeShares([], [24, 76])
    expect(sharesOf(view.layout)).toEqual([24, 76])
  })

  it('beginnt nach ✕ und neuer Teilung wieder bei 50/50', () => {
    viewPanes.moveDivider([], 0, 30, none)
    void view.navigate({ type: 'close', pane: 'p2' })
    void view.navigate({ type: 'split', edge: 'left', content: file('c.md') })
    expect(sharesOf(view.layout)).toEqual([50, 50])
  })

  it('behält das Verhältnis, wenn ein Feld etwas anderes zeigt', () => {
    viewPanes.moveDivider([], 0, 30, none)
    void view.navigate({ type: 'replace', pane: 'p2', content: file('c.md') })
    void view.navigate({ type: 'replace', pane: 'p2', content: session('s2') })
    viewPanes.activate('p1')
    // Steht es schon im Feld, wird nur dieses aktiv.
    void view.navigate({ type: 'open', content: session('s2'), edge: 'right' })
    expect(view.activePane).toBe('p2')
    expect(sharesOf(view.layout)).toEqual([30, 70])
  })

  it('verschiebt ohne Teilung nichts', () => {
    void view.navigate({ type: 'close', pane: 'p1' })
    viewPanes.moveDivider([], 0, 30, none)
    expect(view.layout?.root.kind).toBe('pane')
  })

  it('merkt, solange ein Teiler gezogen wird', () => {
    viewPanes.setDividerMoving(true)
    expect(viewPanes.dividerMoving).toBe(true)
    viewPanes.setDividerMoving(false)
    expect(viewPanes.dividerMoving).toBe(false)
  })
})

describe('was der Hauptbereich zeigt', () => {
  it('Raster, Listen, Features und Board unter dem Vollbild', () => {
    expect(view.activeFile).toBe('a.md')
    void view.navigate({ type: 'board', feature: 'f' })
    expect(view.workflowView).toBe('board')
    void view.navigate({ type: 'leave' })
    expect(view.view).toEqual({ kind: 'board', feature: 'f' })
    void view.navigate({ type: 'page', kind: 'ended' })
    expect(view.page).toBe('ended')
    expect(view.workflowView).toBeUndefined()
    void view.navigate({ type: 'starting' })
    expect(view.newSessionShown).toBe(true)
    expect(view.activeTerminal).toBeUndefined()
    expect(view.panes).toEqual([])
  })

  it('Zurück und Vor: Dieselbe Teilung behält den Teiler, eine neue beginnt in der Mitte', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.moveDivider([], 0, 30, () => 0)
    void view.navigate({ type: 'restore', view: openView(file('x.md'), { side: 'right', content: file('y.md') }) })
    expect(sharesOf(view.layout)).toEqual([30, 70])
    void view.navigate({ type: 'restore', view: openView(file('x.md')) })
    void view.navigate({ type: 'restore', view: openView(file('x.md'), { side: 'right', content: file('y.md') }) })
    expect(sharesOf(view.layout)).toEqual([50, 50])
  })

  it('Zurück und Vor: Was schon in einem Feld steht, bleibt in diesem Feld; alles andere bekommt eine neue ID (app-rahmen/44)', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    // Der Eintrag kennt alte IDs: p1 zeigt dort etwas anderes, p9 gibt es nicht.
    void view.navigate({
      type: 'restore',
      view: {
        kind: 'open',
        layout: {
          root: {
            kind: 'split',
            direction: 'column',
            shares: [50, 50],
            children: [
              { kind: 'pane', id: 'p1', content: file('b.md') },
              { kind: 'pane', id: 'p9', content: file('c.md') }
            ]
          },
          active: 'p9'
        }
      }
    })
    expect(ids()).toEqual(['p2', 'p3'])
    expect(view.contentOf('p2')).toEqual(file('b.md'))
    expect(view.activePane).toBe('p3')
    expect(view.restorations).toBe(1)
    void view.navigate({ type: 'split', edge: 'right', content: file('y.md') })
    expect(ids()).toEqual(['p2', 'p3', 'p4'])
  })

  it('Zurück und Vor im Workspace-Tab bleiben in ihm; das Feld, das bleibt, behält seine ID (app-rahmen/44, 96)', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    const workspace = viewTabs.frontTab?.id
    void view.navigate({ type: 'restore', view: openView(file('a.md')) })
    expect(viewTabs.frontTab?.id).toBe(workspace)
    expect(viewTabs.frontTab?.kind).toBe('workspace')
    expect(ids()).toEqual(['p1'])
    void view.navigate({
      type: 'restore',
      view: openView(file('a.md'), { side: 'right', content: file('b.md'), active: 'base' })
    })
    expect(viewTabs.frontTab?.id).toBe(workspace)
    expect(viewTabs.tabs.list).toHaveLength(1)
    expect(ids()[0]).toBe('p1')
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('b.md')])
    expect(view.activePane).toBe('p1')
  })

  it('keine Grenze für die Zahl der Felder', () => {
    for (let at = 0; at < 12; at++) void view.navigate({ type: 'split', edge: at % 2 ? 'bottom' : 'right' })
    expect(view.panes).toHaveLength(13)
    expect(view.activePane).toBe('p13')
    expect(view.contentOf('p13')).toBeUndefined()
  })

  it('Session und Leseansicht des aktiven Feldes', () => {
    void view.navigate({ type: 'show', content: session('a') })
    expect([view.activeTerminal, view.activeReading, view.activeFile]).toEqual(['a', undefined, undefined])
    void view.navigate({ type: 'show', content: session('a', true) })
    expect([view.activeTerminal, view.activeReading]).toEqual([undefined, 'a'])
  })
})

describe('Feld schließen', () => {
  it('allein im Workspace-Tab mit Inhalt hat das Feld ein ✕ und bleibt danach leer stehen, dann ohne ✕', async () => {
    setActivePinia(createPinia())
    view = useViewStore()
    viewPanes = useViewPanesStore()
    viewTabs = useViewTabsStore()
    viewOpen = useViewOpenStore()
    void view.navigate([
      { type: 'workspace' },
      { type: 'arrange', layout: { root: { kind: 'pane', id: 'p1', content: file('a.md') }, active: 'p1' } }
    ])
    expect(viewPanes.canClosePane('p1')).toBe(true)
    expect(viewPanes.canClosePane(undefined)).toBe(false)
    await view.navigate({ type: 'close-pane', pane: 'p1' })
    expect(view.panes.map(({ id, content }) => [id, content])).toEqual([['p1', undefined]])
    expect(viewPanes.canClosePane('p1')).toBe(false)
  })
})

describe('Feld vorübergehend vergrößern (app-rahmen/42)', () => {
  it('mit nur einem Feld geschieht nichts', () => {
    viewPanes.toggleMaximized()
    expect(viewPanes.maximized).toBeUndefined()
    expect(viewPanes.restore()).toBe(false)
  })

  it('vergrößert das aktive Feld und stellt es wieder her, ohne die Ansicht zu ändern', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    const before = view.view
    viewPanes.toggleMaximized()
    expect(viewPanes.maximized).toBe('p2')
    expect(view.view).toBe(before)
    expect(view.panes).toHaveLength(2)
    viewPanes.toggleMaximized()
    expect(viewPanes.maximized).toBeUndefined()
    expect(view.view).toBe(before)
  })

  it('der Knopf eines anderen Feldes macht es zuerst aktiv', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.toggleMaximized('p1')
    expect([viewPanes.maximized, view.activePane]).toEqual(['p1', 'p1'])
  })

  it('restore meldet, ob etwas vergrößert war', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.toggleMaximized()
    expect(viewPanes.restore()).toBe(true)
    expect(viewPanes.maximized).toBeUndefined()
  })

  it('Teilen, Schließen, ein anderes aktives Feld und das Verlassen heben es auf', () => {
    const events: Array<() => ViewEvent> = [
      () => ({ type: 'split', edge: 'bottom' }),
      () => ({ type: 'close', pane: view.panes[0]!.id }),
      () => ({ type: 'move', pane: 'p1', target: 'p2', edge: 'bottom' }),
      () => ({ type: 'activate', pane: view.panes[0]!.id }),
      () => ({ type: 'leave' })
    ]
    for (const event of events) {
      setActivePinia(createPinia())
      view = useViewStore()
      viewPanes = useViewPanesStore()
      viewTabs = useViewTabsStore()
      viewOpen = useViewOpenStore()
      void view.navigate({ type: 'show', content: file('a.md') })
      void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
      viewPanes.toggleMaximized()
      expect(viewPanes.maximized).toBeDefined()
      void view.navigate(event())
      expect(viewPanes.maximized).toBeUndefined()
    }
  })

  it('die Datei des vergrößerten Feldes noch einmal öffnen lässt es vergrößert', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.toggleMaximized()
    void view.navigate({ type: 'open', content: file('b.md'), edge: 'right' })
    expect(viewPanes.maximized).toBe('p2')
  })

  it('eine andere Datei bekommt ein neues Feld: Das Vergrößern endet (terminal/35)', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.toggleMaximized()
    void view.navigate({ type: 'open', content: file('c.md'), edge: 'right' })
    expect(viewPanes.maximized).toBeUndefined()
    expect(view.activeFile).toBe('c.md')
    expect(view.panes).toHaveLength(3)
  })

  it('Zurück und Vor heben es auf', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    viewPanes.toggleMaximized()
    void view.navigate({ type: 'restore', view: view.view })
    expect(viewPanes.maximized).toBeUndefined()
  })
})

describe('Datei aus einer Session in der Detailansicht (terminal/59)', () => {
  const inTabs = (path: string): boolean =>
    viewTabs.tabPanes.some(({ content }) => content?.kind === 'file' && content.path === path)

  it('kommt neben die Session, die sichtbar bleibt, samt dem Sprung; der lose Tab wird Workspace-Tab, der andere bleibt', async () => {
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    await viewOpen.showAlone(session('s1'))
    await viewOpen.showFileFromTerminal('src/foo.ts', { line: 3 })
    expect(viewTabs.frontTab?.kind).toBe('workspace')
    expect(view.terminalIds).toEqual(['s1'])
    expect(view.activeFile).toBe('src/foo.ts')
    expect(inTabs('a.md')).toBe(true)
    expect(viewTabs.tabs.list.map(({ kind }) => kind)).toEqual(['workspace', 'workspace'])
    expect(viewOpen.jumpOf(viewTabs.paneOfFile('src/foo.ts')!)).toEqual({ path: 'src/foo.ts', line: 3 })
  })

  it('aus einer Datei allein im losen Tab ersetzt sie diese dort (Entscheidung 22); der Workspace-Tab bleibt', async () => {
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    await viewOpen.showAlone(file('c.md'))
    await viewOpen.showFileFromTerminal('src/foo.ts')
    expect(inTabs('c.md')).toBe(false)
    expect(inTabs('a.md')).toBe(true)
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.activeFile).toBe('src/foo.ts')
  })
})

describe('Cmd+P und schlichtes Öffnen einer Datei (Entscheidung 22)', () => {
  const inTabs = (path: string): boolean =>
    viewTabs.tabPanes.some(({ content }) => content?.kind === 'file' && content.path === path)

  it('aus einer Session allein im losen Tab ersetzt die Datei sie dort, statt zu teilen', async () => {
    await viewOpen.showAlone(session('s1'))
    await viewOpen.showFile('src/foo.ts', { line: 3 })
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.panes.map(({ content }) => content)).toEqual([file('src/foo.ts')])
    expect(viewOpen.jumpOf(viewTabs.paneOfFile('src/foo.ts')!)).toEqual({ path: 'src/foo.ts', line: 3 })
  })

  it('aus einem festen Tab mit einer Session allein in den losen Tab; der feste bleibt, wie er war', async () => {
    await viewOpen.showAlone(session('s1'))
    await viewTabs.keepTab(viewTabs.frontTab!.id)
    const kept = viewTabs.frontTab!.id
    await viewOpen.showFile('src/foo.ts')
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(view.activeFile).toBe('src/foo.ts')
    expect(viewTabs.tabList.find(({ id }) => id === kept)?.view).toMatchObject({ kind: 'open' })
    expect(viewTabs.tabs.list.find(({ id }) => id === kept)?.kind).toBe('kept')
    expect(viewTabs.tabPanes.filter(({ content }) => content?.kind === 'session')).toHaveLength(1)
  })

  it('ein Pfad aus dem Terminal in einem festen Tab geht ebenso in den losen Tab (Entscheidung 23)', async () => {
    await viewOpen.showAlone(session('s1'))
    await viewTabs.keepTab(viewTabs.frontTab!.id)
    await viewOpen.showFileFromTerminal('src/foo.ts')
    expect(viewTabs.frontTab?.kind).toBe('loose')
    expect(inTabs('src/foo.ts')).toBe(true)
  })
})

describe('Zur Zeile springen (terminal/60)', () => {
  it('legt das Ziel am Feld der Datei ab; ein zweiter Aufruf setzt das neue Ziel im selben Feld', async () => {
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const pane = viewTabs.paneOfFile('src/foo.ts')!
    expect(viewOpen.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 42 })

    await viewOpen.showFile('src/foo.ts', { line: 7, column: 3 })
    expect(viewTabs.paneOfFile('src/foo.ts')).toBe(pane)
    expect(viewOpen.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 7, column: 3 })
  })

  it('ist kein Wechsel der Ansicht: Inhalt, Verlauf und gespeicherte Anordnung bleiben ohne Ziel', async () => {
    await viewOpen.showFile('src/foo.ts')
    const before = view.view
    const changes: unknown[] = []
    view.onNavigated((change) => changes.push(change))

    await viewOpen.showFile('src/foo.ts', { line: 42, column: 7 })
    expect(view.view).toBe(before)
    expect(changes).toEqual([])
    expect(view.contentOf(viewTabs.paneOfFile('src/foo.ts'))).toEqual(file('src/foo.ts'))
    expect(JSON.stringify(toStored(view.layout!))).not.toMatch(/line|column/)
  })

  it('gilt nur einmal: nach dem Abholen ist es weg, ein späterer Sprung bleibt', async () => {
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const pane = viewTabs.paneOfFile('src/foo.ts')!
    const first = viewOpen.jumpOf(pane)!
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const second = viewOpen.jumpOf(pane)!
    expect(second).not.toBe(first)

    viewOpen.takeJump(pane, first)
    expect(viewOpen.jumpOf(pane)).toBe(second)
    viewOpen.takeJump(pane, second)
    expect(viewOpen.jumpOf(pane)).toBeUndefined()
  })

  it('verfällt, wenn sein Feld geht', async () => {
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const pane = viewTabs.paneOfFile('src/foo.ts')!
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    await view.navigate({ type: 'close', pane })
    expect(viewOpen.jumpOf(pane)).toBeUndefined()
  })

  it('verfällt, wenn sein Feld eine andere Datei zeigt; zurück zur Datei springt es nicht mehr', async () => {
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const pane = viewTabs.paneOfFile('src/foo.ts')!
    await view.navigate({ type: 'replace', pane, content: file('b.md') })
    expect(viewOpen.jumpOf(pane)).toBeUndefined()
    await view.navigate({ type: 'replace', pane, content: file('src/foo.ts') })
    expect(viewOpen.jumpOf(pane)).toBeUndefined()
  })

  it('bleibt, solange der Workspace-Tab hinter dem Raster wartet', async () => {
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    await viewOpen.showFile('src/foo.ts', { line: 42 })
    const pane = viewTabs.paneOfFile('src/foo.ts')!
    await view.navigate({ type: 'leave' })
    expect(viewOpen.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 42 })
  })

  it('ohne Ziel springt nichts', async () => {
    await viewOpen.showFile('src/foo.ts')
    expect(viewOpen.jumpOf(viewTabs.paneOfFile('src/foo.ts')!)).toBeUndefined()
  })
})
