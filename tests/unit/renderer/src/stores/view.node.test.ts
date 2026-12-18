import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content, Layout } from '@src/renderer/src/frame/layout'
import { toStored } from '@src/renderer/src/frame/layout-memory'
import type { ViewEvent } from '@src/renderer/src/frame/main-view'
import { useViewStore } from '@src/renderer/src/stores/view'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
const session = (id: string, reading = false): Content => ({ kind: 'session', id: sid(id), reading })
const sharesOf = (layout: Layout | undefined): number[] | undefined =>
  layout?.root.kind === 'split' ? layout.root.shares : undefined
const ids = (): string[] => view.panes.map(({ id }) => id)

let view: ReturnType<typeof useViewStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  void view.navigate({ type: 'show', content: file('a.md') })
})

describe('Randzonen beim Ziehen (app-rahmen/38)', () => {
  it('die Vorschau ändert die Anordnung nicht, nur das Ziel', () => {
    const before = view.view
    view.hover({ pane: 'p1', edge: 'bottom' })
    expect(view.hovering).toEqual({ pane: 'p1', edge: 'bottom' })
    expect(view.view).toBe(before)
    view.hover({ pane: 'root', edge: 'left' })
    expect(view.hovering).toEqual({ pane: 'root', edge: 'left' })
    view.hover(undefined)
    expect(view.hovering).toBeUndefined()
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
    expect(view.paneOfTerminal(sid('s1'))).toBe('p2')
    expect(view.paneOfSession(sid('s1'))).toBe('p2')
    void view.navigate({ type: 'replace', pane: 'p2', content: session('s1', true) })
    expect(view.terminalIds).toEqual([])
    expect(view.paneOfTerminal(sid('s1'))).toBeUndefined()
    expect(view.paneOfSession(sid('s1'))).toBe('p2')
    expect(view.contentOf('p2')).toEqual(session('s1', true))
    expect(view.contentOf(undefined)).toBeUndefined()
  })

  it('gibt die Tastatur nur dem Terminal des aktiven Feldes', () => {
    void view.navigate({ type: 'show', content: session('a') })
    expect(view.hasKeys(sid('a'))).toBe(true)
    void view.navigate({ type: 'split', edge: 'right', content: session('b') })
    expect(view.hasKeys(sid('a'))).toBe(false)
    expect(view.hasKeys(sid('b'))).toBe(true)
    view.activate('p1')
    expect(view.hasKeys(sid('a'))).toBe(true)
    expect(view.activePane).toBe('p1')
    expect(view.activeTerminal).toBe('a')
    view.activate(undefined)
    expect(view.activePane).toBe('p1')
  })
})

describe('Teiler verschieben', () => {
  beforeEach(() => void view.navigate({ type: 'split', edge: 'right', content: file('b.md') }))
  const none = (): number => 0

  it('beginnt jede Teilung bei 50/50 und verschiebt stufenlos', () => {
    expect(sharesOf(view.layout)).toEqual([50, 50])
    view.moveDivider([], 0, 30, none)
    expect(sharesOf(view.layout)).toEqual([30, 70])
    view.moveDivider([], 0, 72.5, none)
    expect(sharesOf(view.layout)).toEqual([72.5, 27.5])
  })

  it('stoppt an der Mindestgröße, die der Teiler je Kind angibt', () => {
    view.moveDivider([], 0, 3, () => 24)
    expect(sharesOf(view.layout)).toEqual([24, 76])
    view.moveDivider([], 0, 99, () => 24)
    expect(sharesOf(view.layout)).toEqual([76, 24])
  })

  it('übernimmt vor dem Ziehen die gezeichneten Anteile', () => {
    view.takeShares([], [24, 76])
    expect(sharesOf(view.layout)).toEqual([24, 76])
  })

  it('beginnt nach ✕ und neuer Teilung wieder bei 50/50', () => {
    view.moveDivider([], 0, 30, none)
    void view.navigate({ type: 'close', pane: 'p2' })
    void view.navigate({ type: 'split', edge: 'left', content: file('c.md') })
    expect(sharesOf(view.layout)).toEqual([50, 50])
  })

  it('behält das Verhältnis, wenn ein Feld etwas anderes zeigt', () => {
    view.moveDivider([], 0, 30, none)
    void view.navigate({ type: 'replace', pane: 'p2', content: file('c.md') })
    void view.navigate({ type: 'replace', pane: 'p2', content: session('s2') })
    view.activate('p1')
    // Steht es schon im Feld, wird nur dieses aktiv.
    void view.navigate({ type: 'open', content: session('s2'), edge: 'right' })
    expect(view.activePane).toBe('p2')
    expect(sharesOf(view.layout)).toEqual([30, 70])
  })

  it('verschiebt ohne Teilung nichts', () => {
    void view.navigate({ type: 'close', pane: 'p1' })
    view.moveDivider([], 0, 30, none)
    expect(view.layout?.root.kind).toBe('pane')
  })

  it('merkt, solange ein Teiler gezogen wird', () => {
    view.setDividerMoving(true)
    expect(view.dividerMoving).toBe(true)
    view.setDividerMoving(false)
    expect(view.dividerMoving).toBe(false)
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
    view.moveDivider([], 0, 30, () => 0)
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

  it('Zurück und Vor aus der Anordnung heraus behalten sie wie Zurück zum Raster; zurück kommt sie mit denselben Feldern (app-rahmen/44)', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.moveDivider([], 0, 30, () => 0)
    const shown = view.layout
    void view.navigate({ type: 'restore', view: { kind: 'grid' } })
    expect(view.view).toEqual({ kind: 'grid' })
    expect(view.parked).toBe(shown)
    void view.navigate({
      type: 'restore',
      view: openView(file('a.md'), { side: 'right', content: file('b.md'), active: 'base' })
    })
    expect(view.parked).toBeUndefined()
    expect(ids()).toEqual(['p1', 'p2'])
    expect(view.activePane).toBe('p1')
    expect(sharesOf(view.layout)).toEqual([30, 70])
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
  it('allein mit Inhalt hat das Feld ein ✕ und bleibt danach leer stehen, dann ohne ✕', async () => {
    void view.navigate({
      type: 'arrange',
      layout: { root: { kind: 'pane', id: 'p1', content: file('a.md') }, active: 'p1' }
    })
    expect(view.canClosePane('p1')).toBe(true)
    expect(view.canClosePane(undefined)).toBe(false)
    await view.navigate({ type: 'close-pane', pane: 'p1' })
    expect(view.panes.map(({ id, content }) => [id, content])).toEqual([['p1', undefined]])
    expect(view.canClosePane('p1')).toBe(false)
  })
})

describe('Feld vorübergehend vergrößern (app-rahmen/42)', () => {
  it('mit nur einem Feld geschieht nichts', () => {
    view.toggleMaximized()
    expect(view.maximized).toBeUndefined()
    expect(view.restore()).toBe(false)
  })

  it('vergrößert das aktive Feld und stellt es wieder her, ohne die Ansicht zu ändern', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    const before = view.view
    view.toggleMaximized()
    expect(view.maximized).toBe('p2')
    expect(view.view).toBe(before)
    expect(view.panes).toHaveLength(2)
    view.toggleMaximized()
    expect(view.maximized).toBeUndefined()
    expect(view.view).toBe(before)
  })

  it('der Knopf eines anderen Feldes macht es zuerst aktiv', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.toggleMaximized('p1')
    expect([view.maximized, view.activePane]).toEqual(['p1', 'p1'])
  })

  it('restore meldet, ob etwas vergrößert war', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.toggleMaximized()
    expect(view.restore()).toBe(true)
    expect(view.maximized).toBeUndefined()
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
      void view.navigate({ type: 'show', content: file('a.md') })
      void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
      view.toggleMaximized()
      expect(view.maximized).toBeDefined()
      void view.navigate(event())
      expect(view.maximized).toBeUndefined()
    }
  })

  it('die Datei des vergrößerten Feldes noch einmal öffnen lässt es vergrößert', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.toggleMaximized()
    void view.navigate({ type: 'open', content: file('b.md'), edge: 'right' })
    expect(view.maximized).toBe('p2')
  })

  it('eine andere Datei bekommt ein neues Feld: Das Vergrößern endet (terminal/35)', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.toggleMaximized()
    void view.navigate({ type: 'open', content: file('c.md'), edge: 'right' })
    expect(view.maximized).toBeUndefined()
    expect(view.activeFile).toBe('c.md')
    expect(view.panes).toHaveLength(3)
  })

  it('Zurück und Vor heben es auf', () => {
    void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    view.toggleMaximized()
    void view.navigate({ type: 'restore', view: view.view })
    expect(view.maximized).toBeUndefined()
  })
})

describe('Datei aus einer Session in der Detailansicht (terminal/59)', () => {
  it('kommt neben die Session, die sichtbar bleibt, samt dem Sprung; die Anordnung bleibt', async () => {
    await view.showDetail(session('s1'))
    await view.showFile('src/foo.ts', { line: 3 })
    expect(view.view.kind).toBe('open')
    expect(view.terminalIds).toEqual(['s1'])
    expect(view.activeFile).toBe('src/foo.ts')
    expect(view.paneOfFile('a.md')).toBeDefined()
    expect(view.jumpOf(view.paneOfFile('src/foo.ts')!)).toEqual({ path: 'src/foo.ts', line: 3 })
  })

  it('aus einer Datei in der Detailansicht öffnet sie wie bisher in der Anordnung', async () => {
    await view.showDetail(file('b.md'))
    await view.showFile('src/foo.ts')
    expect(view.paneOfFile('b.md')).toBeUndefined()
    expect(view.paneOfFile('a.md')).toBeDefined()
    expect(view.activeFile).toBe('src/foo.ts')
  })
})

describe('Zur Zeile springen (terminal/60)', () => {
  it('legt das Ziel am Feld der Datei ab; ein zweiter Aufruf setzt das neue Ziel im selben Feld', async () => {
    await view.showFile('src/foo.ts', { line: 42 })
    const pane = view.paneOfFile('src/foo.ts')!
    expect(view.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 42 })

    await view.showFile('src/foo.ts', { line: 7, column: 3 })
    expect(view.paneOfFile('src/foo.ts')).toBe(pane)
    expect(view.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 7, column: 3 })
  })

  it('ist kein Wechsel der Ansicht: Inhalt, Verlauf und gespeicherte Anordnung bleiben ohne Ziel', async () => {
    await view.showFile('src/foo.ts')
    const before = view.view
    const changes: unknown[] = []
    view.onNavigated((change) => changes.push(change))

    await view.showFile('src/foo.ts', { line: 42, column: 7 })
    expect(view.view).toBe(before)
    expect(changes).toEqual([])
    expect(view.contentOf(view.paneOfFile('src/foo.ts'))).toEqual(file('src/foo.ts'))
    expect(JSON.stringify(toStored(view.layout!))).not.toMatch(/line|column/)
  })

  it('gilt nur einmal: nach dem Abholen ist es weg, ein späterer Sprung bleibt', async () => {
    await view.showFile('src/foo.ts', { line: 42 })
    const pane = view.paneOfFile('src/foo.ts')!
    const first = view.jumpOf(pane)!
    await view.showFile('src/foo.ts', { line: 42 })
    const second = view.jumpOf(pane)!
    expect(second).not.toBe(first)

    view.takeJump(pane, first)
    expect(view.jumpOf(pane)).toBe(second)
    view.takeJump(pane, second)
    expect(view.jumpOf(pane)).toBeUndefined()
  })

  it('verfällt, wenn sein Feld geht', async () => {
    await view.showFile('src/foo.ts', { line: 42 })
    const pane = view.paneOfFile('src/foo.ts')!
    await view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
    await view.navigate({ type: 'close', pane })
    expect(view.jumpOf(pane)).toBeUndefined()
  })

  it('verfällt, wenn sein Feld eine andere Datei zeigt; zurück zur Datei springt es nicht mehr', async () => {
    await view.showFile('src/foo.ts', { line: 42 })
    const pane = view.paneOfFile('src/foo.ts')!
    await view.navigate({ type: 'replace', pane, content: file('b.md') })
    expect(view.jumpOf(pane)).toBeUndefined()
    await view.navigate({ type: 'replace', pane, content: file('src/foo.ts') })
    expect(view.jumpOf(pane)).toBeUndefined()
  })

  it('bleibt, solange die Anordnung nur behalten ist (zurück zum Raster)', async () => {
    await view.showFile('src/foo.ts', { line: 42 })
    const pane = view.paneOfFile('src/foo.ts')!
    await view.park()
    expect(view.jumpOf(pane)).toEqual({ path: 'src/foo.ts', line: 42 })
  })

  it('ohne Ziel springt nichts', async () => {
    await view.showFile('src/foo.ts')
    expect(view.jumpOf(view.paneOfFile('src/foo.ts')!)).toBeUndefined()
  })
})
