import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '@tests/unit/api-module'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { setShares, single, split, type Content } from '@src/renderer/src/frame/layout'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useViewStore, type ViewChange } from '@src/renderer/src/stores/view'

/** `navigate` (user-interface/10): erst die Wächter, dann der Reducer, dann Eintritt und Austritt. */

fakeApi()

const file = (path: string): Content => ({ kind: 'file', path })

/** Eine Datei mit Änderungen, die nicht von selbst speichert: Sie fragt. */
function dirty(path: string): EditGuard {
  return {
    path,
    name: path,
    isDirty: () => true,
    canAutoSave: () => false,
    save: vi.fn(() => Promise.resolve(true)),
    autoSave: vi.fn(() => Promise.resolve(false)),
    snapshot: () => undefined
  }
}

let view: ReturnType<typeof useViewStore>
let editing: ReturnType<typeof useEditingStore>
let guards: ReturnType<typeof useLeaveGuardsStore>
beforeEach(async () => {
  setActivePinia(createPinia())
  view = useViewStore()
  editing = useEditingStore()
  guards = useLeaveGuardsStore()
  await view.navigate([
    { type: 'show', content: file('a.md') },
    { type: 'split', edge: 'right', content: file('b.md') }
  ])
})

/** Wartet auf die Rückfrage für ungespeicherte Dateien und antwortet. */
async function answer(choice: 'save' | 'discard' | 'cancel'): Promise<void> {
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve(choice)
}

describe('navigate: Wächter für ungespeicherte Dateien', () => {
  it('ein Feld mit Änderungen zu schließen fragt; „Abbrechen“ lässt alles, wie es war', async () => {
    editing.register('p1', dirty('a.md'))
    const before = view.view
    const closing = view.navigate({ type: 'close', pane: 'p1' })
    // Bis zur Antwort steht die Ansicht.
    expect(view.view).toBe(before)
    await answer('cancel')
    expect(await closing).toBe(false)
    expect(view.view).toBe(before)
  })

  it('„Verwerfen“ schließt das Feld', async () => {
    editing.register('p1', dirty('a.md'))
    const closing = view.navigate({ type: 'close', pane: 'p1' })
    await answer('discard')
    expect(await closing).toBe(true)
    expect(view.panes.map(({ content }) => content)).toEqual([file('b.md')])
  })

  it('ein Weg, der kein Feld schließt, fragt nicht und wirkt sofort', () => {
    editing.register('p1', dirty('a.md'))
    void view.navigate({ type: 'split', edge: 'bottom', content: file('c.md') })
    expect(editing.asking).toBeUndefined()
    expect(view.panes).toHaveLength(3)
  })

  it('zurück zum Raster fragt nicht: Die Anordnung bleibt behalten (app-rahmen/43)', () => {
    editing.register('p1', dirty('a.md'))
    void view.navigate({ type: 'park' })
    expect(editing.asking).toBeUndefined()
    expect(view.view).toEqual({ kind: 'grid' })
    expect(view.parked).toBeDefined()
  })

  it('Wege von selbst (`ask: false`) fragen nicht, auch mit Änderungen', () => {
    editing.register('p1', dirty('a.md'))
    void view.navigate({ type: 'close', pane: 'p1' }, { ask: false })
    expect(editing.asking).toBeUndefined()
    expect(view.panes).toHaveLength(1)
  })
})

describe('navigate: Wächter einer Canvas', () => {
  it('eine Canvas mit Ungeschriebenem fragt ihren Wächter; „nein“ lässt das Feld', async () => {
    const guard = vi.fn(() => Promise.resolve(false))
    guards.registerLeaveGuard('p2', guard, () => true)
    expect(await view.navigate({ type: 'close', pane: 'p2' })).toBe(false)
    expect(guard).toHaveBeenCalledOnce()
    expect(view.panes).toHaveLength(2)
  })

  it('„ja“ schließt das Feld', async () => {
    guards.registerLeaveGuard(
      'p2',
      () => Promise.resolve(true),
      () => true
    )
    expect(await view.navigate({ type: 'close', pane: 'p2' })).toBe(true)
    expect(view.panes).toHaveLength(1)
  })

  it('ohne Ungeschriebenes fragt die Canvas nicht', async () => {
    const guard = vi.fn(() => Promise.resolve(false))
    guards.registerLeaveGuard('p2', guard, () => false)
    expect(await view.navigate({ type: 'close', pane: 'p2' })).toBe(true)
    expect(guard).not.toHaveBeenCalled()
  })
})

describe('navigate: Eintritt und Austritt', () => {
  it('mehrere Schritte sind ein Wechsel: Die Zuhörer hören einmal, mit dem, was gegangen ist', () => {
    const heard: ViewChange[] = []
    view.onNavigated((change) => heard.push(change))
    void view.navigate([
      { type: 'replace', pane: 'p1', content: file('c.md') },
      { type: 'activate', pane: 'p1' }
    ])
    expect(heard).toHaveLength(1)
    expect(heard[0]!.left).toEqual([file('a.md')])
    expect(heard[0]!.after).toBe(view.view)
  })

  it('ein Wechsel ohne Wirkung meldet nichts; nach der Abmeldung hört niemand mehr', () => {
    const listener = vi.fn()
    const stop = view.onNavigated(listener)
    void view.navigate({ type: 'activate', pane: view.activePane! })
    expect(listener).not.toHaveBeenCalled()
    stop()
    void view.navigate({ type: 'activate', pane: 'p1' })
    expect(listener).not.toHaveBeenCalled()
  })

  it('Zurück und Vor zählen jedes Wiederherstellen', () => {
    const now = view.view
    void view.navigate({ type: 'restore', view: { kind: 'grid' } })
    void view.navigate({ type: 'restore', view: now })
    expect(view.restorations).toBe(2)
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('b.md')])
  })
})

describe('Dateien im Hauptbereich', () => {
  it('gelöschte Dateien schließen ihre Felder, ohne zu fragen (dateien/24); bleibt keins, geht das Vollbild', () => {
    editing.register('p1', dirty('a.md'))
    view.closeDeletedFiles((path) => path === 'a.md')
    expect(editing.asking).toBeUndefined()
    expect(view.panes.map(({ content }) => content)).toEqual([file('b.md')])
    view.closeDeletedFiles(() => true)
    expect(view.layout).toBeUndefined()
  })

  it('„Rechts daneben öffnen“ ohne Anordnung öffnet die Datei im Vollbild', async () => {
    await view.navigate({ type: 'leave' }, { ask: false })
    view.showFileBeside('c.md')
    expect(view.panes.map(({ content }) => content)).toEqual([file('c.md')])
  })

  it('„Daneben öffnen“ mit Zeile: das neue Feld springt dorthin, auch ohne Anordnung (suche/06)', async () => {
    view.showFileBeside('src/c.ts', 'right', { line: 9, column: 2 })
    await vi.waitFor(() => expect(view.paneOfFile('src/c.ts')).toBeDefined())
    expect(view.paneOfFile('a.md')).toBeDefined()
    await vi.waitFor(() =>
      expect(view.jumpOf(view.paneOfFile('src/c.ts')!)).toEqual({ path: 'src/c.ts', line: 9, column: 2 })
    )

    await view.navigate({ type: 'leave' }, { ask: false })
    view.showFileBeside('d.ts', 'right', { line: 4 })
    await vi.waitFor(() => expect(view.jumpOf(view.paneOfFile('d.ts')!)).toEqual({ path: 'd.ts', line: 4 }))
  })
})

describe('Workspace wechseln', () => {
  it('übernimmt Zielgrößen und aktive Position, behält aber die Laufzeit-ID beider Dateien', async () => {
    editing.register('p1', dirty('a.md'))
    const target = split(single('p30', file('b.md')), 'p30', 'right', 'p31', file('a.md'))
    const restored = setShares(target, [], [25, 75])
    expect(await view.switchWorkspace({ ...restored, durable: true })).toBe(true)
    expect(view.layout).toMatchObject({ durable: true, active: 'p1', root: { shares: [25, 75] } })
    expect(view.panes.map(({ id }) => id)).toEqual(['p2', 'p1'])
    expect(editing.asking).toBeUndefined()
  })

  it('„Abbrechen“ nach einer Speicherentscheidung lässt beide Entwürfe und den Zoom stehen', async () => {
    const first = dirty('a.md')
    const second = dirty('b.md')
    editing.register(view.panes[0]!.id, first)
    editing.register(view.panes[1]!.id, second)
    view.toggleMaximized()
    const before = view.view
    const zoom = view.maximized
    const onCommit = vi.fn()
    const result = view.switchWorkspace(undefined, { history: 'reset', onCommit })
    await answer('save')
    await answer('cancel')
    expect(await result).toBe(false)
    expect(first.autoSave).not.toHaveBeenCalled()
    expect(first.save).not.toHaveBeenCalled()
    expect(second.save).not.toHaveBeenCalled()
    expect(view.view).toBe(before)
    expect(view.maximized).toBe(zoom)
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('ein inzwischen geändertes Ausgangslayout wird nach der Rückfrage nicht ersetzt', async () => {
    const first = dirty('a.md')
    editing.register(view.panes[0]!.id, first)
    const result = view.switchWorkspace(undefined)
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    view.takeShares([], [25, 75])
    editing.asking!.resolve('save')
    expect(await result).toBe(false)
    expect(view.layout?.root).toMatchObject({ shares: [25, 75] })
    expect(first.autoSave).not.toHaveBeenCalled()
    expect(first.save).not.toHaveBeenCalled()
  })

  it('verwirft eine Canvas erst, wenn alle Rückfragen bestätigt sind', async () => {
    const discard = vi.fn()
    guards.registerLeaveGuard(
      view.panes[0]!.id,
      () => Promise.resolve(true),
      () => true,
      () => Promise.resolve({ finish: discard })
    )
    editing.register(view.panes[1]!.id, dirty('b.md'))
    const refused = view.switchWorkspace(undefined)
    await answer('cancel')
    expect(await refused).toBe(false)
    expect(discard).not.toHaveBeenCalled()

    const accepted = view.switchWorkspace(undefined)
    await answer('discard')
    expect(await accepted).toBe(true)
    expect(discard).toHaveBeenCalledOnce()
  })
})
