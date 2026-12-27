import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { single, type Content } from '@src/renderer/src/frame/layout'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import type { PaneId } from '@src/shared/pane'

/** Entwürfe über einen Wechsel des Tabs (app-rahmen/94, Entscheidung 21): Wechseln fragt nie, Schließen einmal. */

const file = (path: string): Content => ({ kind: 'file', path })

let view: ReturnType<typeof useViewStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
let editing: ReturnType<typeof useEditingStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewTabs = useViewTabsStore()
  viewOpen = useViewOpenStore()
  editing = useEditingStore()
})

/** Eine Datei mit Ungespeichertem, wie `FilePreview` sie meldet. */
function dirtyGuard(path: string) {
  let dirty = true
  const guard = {
    path,
    name: path,
    isDirty: () => dirty,
    canAutoSave: () => true,
    snapshot: () => ({ draft: `${path}!`, base: { text: path, hash: path } }),
    save: vi.fn(async () => {
      dirty = false
      return true
    }),
    autoSave: vi.fn(async () => true),
    discardDraft: vi.fn(),
    draftRevision: vi.fn(async () => 'r1')
  } satisfies EditGuard
  return guard
}

/**
 * Was `FilePreview` beim Abbau tut: Hält ein Tab die Datei noch, in ihrem Feld oder nach einem Umzug in einem anderen,
 * bleibt der Entwurf.
 */
function unmount(pane: PaneId, guard: EditGuard): void {
  if (!editing.park(pane, guard, () => viewTabs.paneOfFile(guard.path) !== undefined)) editing.unregister(pane, guard)
}

/** Ein Workspace-Tab mit zwei geänderten Dateien, davor ein zweiter, leerer Workspace-Tab. */
async function twoTabs() {
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  await viewOpen.open(file('b.md'))
  const first = viewTabs.frontTab!.id
  const a = { pane: viewTabs.paneOfFile('a.md')!, guard: dirtyGuard('a.md') }
  const b = { pane: viewTabs.paneOfFile('b.md')!, guard: dirtyGuard('b.md') }
  for (const one of [a, b]) editing.register(one.pane, one.guard)
  expect(await viewTabs.newWorkspaceTab()).toBe(true)
  for (const one of [a, b]) unmount(one.pane, one.guard)
  return { first, second: viewTabs.frontTab!.id, a, b }
}

describe('Entwürfe in Tabs dahinter', () => {
  it('ein Wechsel zwischen Workspace-Tabs fragt nie, auch nicht eine Canvas; zurück kommt der Entwurf still wieder', async () => {
    const canvas = vi.fn(async () => true)
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.canvas'))
    useLeaveGuardsStore().registerLeaveGuard(view.activePane!, canvas, () => true)
    const { first, second } = await twoTabs()
    expect(editing.asking).toBeUndefined()
    expect(await viewTabs.showTab(first)).toBe(true)
    expect(editing.asking).toBeUndefined()
    expect(editing.takeParked('a.md')).toMatchObject({ draft: 'a.md!', base: { text: 'a.md', hash: 'a.md' } })
    expect(editing.takeParked('a.md')).toBeUndefined()
    expect(await viewTabs.showTab(second)).toBe(true)
    expect(canvas).not.toHaveBeenCalled()
    expect(editing.asking).toBeUndefined()
  })

  it('ein Entwurf hinten zählt als ungespeichert, auch für das Fenster', async () => {
    const { a } = await twoTabs()
    expect(editing.hasUnsaved()).toBe(true)
    expect(editing.hasUnsaved([a.pane])).toBe(true)
  })

  it('Schließen des Tabs dahinter fragt einmal für alle seine Dateien; Abbrechen lässt den Tab', async () => {
    const { first } = await twoTabs()
    const closing = viewTabs.closeTab(first)
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(editing.asking?.message).toBe('„a.md“, „b.md“ haben ungespeicherte Änderungen.')
    editing.asking!.resolve('cancel')
    expect(await closing).toBe(false)
    expect(editing.asking).toBeUndefined()
    expect(viewTabs.tabs.list.some(({ id }) => id === first)).toBe(true)
    expect(editing.hasUnsaved()).toBe(true)
  })

  it('Verwerfen verwirft die gehaltenen Entwürfe, und danach ist nichts mehr ungespeichert', async () => {
    const { first, a, b } = await twoTabs()
    const closing = viewTabs.closeTab(first)
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    editing.asking!.resolve('discard')
    expect(await closing).toBe(true)
    expect(a.guard.discardDraft).toHaveBeenCalledOnce()
    expect(b.guard.discardDraft).toHaveBeenCalledOnce()
    expect(viewTabs.tabs.list.some(({ id }) => id === first)).toBe(false)
    expect(editing.hasUnsaved()).toBe(false)
    expect(editing.takeParked('a.md')).toBeUndefined()
  })

  it('Speichern speichert jeden gehaltenen Entwurf und räumt seine Sicherung weg', async () => {
    const { first, a, b } = await twoTabs()
    const closing = viewTabs.closeTab(first)
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    editing.asking!.resolve('save')
    expect(await closing).toBe(true)
    for (const { guard } of [a, b]) {
      expect(guard.save.mock.calls.length + guard.autoSave.mock.calls.length).toBe(1)
      expect(guard.discardDraft).toHaveBeenCalledOnce()
    }
  })

  it('Fenster schließen findet die gehaltenen Entwürfe; Verwerfen merkt ihre Sicherung', async () => {
    await twoTabs()
    const drafts: { path: string; revision: string }[] = []
    const leaving = editing.confirmLeave('all', drafts)
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(editing.asking?.message).toContain('„a.md“')
    editing.asking!.resolve('discard')
    expect(await leaving).toBe(true)
    expect(drafts).toEqual([
      { path: 'a.md', revision: 'r1' },
      { path: 'b.md', revision: 'r1' }
    ])
  })

  it('ein gespeicherter Workspace nimmt eine geänderte Datei aus dem vorderen Tab mit: keine Rückfrage, der Entwurf zieht mit', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.md'))
    const before = view.activePane!
    const guard = dirtyGuard('a.md')
    editing.register(before, guard)
    expect(await viewTabs.openWorkspaceTab('w1', single('p1', file('a.md')))).toBe(true)
    // Wie Vue: Das Feld des Tabs, der nach hinten geht, hängt ab, ehe das neue Feld die Datei aufnimmt.
    unmount(before, guard)
    expect(editing.asking).toBeUndefined()
    expect(viewTabs.paneOfFile('a.md')).not.toBe(before)
    expect(editing.takeParked('a.md')).toMatchObject({ draft: 'a.md!', base: { text: 'a.md', hash: 'a.md' } })
    expect(editing.hasUnsaved([before])).toBe(false)
  })

  it('ein gespeicherter Workspace nimmt eine geänderte Datei aus einem Tab dahinter mit; ihr Entwurf wartet auf das neue Feld', async () => {
    const { a } = await twoTabs()
    expect(await viewTabs.openWorkspaceTab('w1', single('p1', file('a.md')))).toBe(true)
    expect(editing.asking).toBeUndefined()
    expect(viewTabs.paneOfFile('a.md')).not.toBe(a.pane)
    expect(editing.hasUnsaved()).toBe(true)
    expect(editing.takeParked('a.md')).toMatchObject({ draft: 'a.md!' })
    expect(editing.takeParked('b.md')).toMatchObject({ draft: 'b.md!' })
  })

  it('ein Feld mit geänderter Datei zieht in einen anderen Tab um (app-rahmen/100): keine Rückfrage, der Entwurf zieht mit', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('x.md'))
    const target = viewTabs.frontTab!.id
    await viewTabs.newWorkspaceTab()
    await viewOpen.open(file('a.md'))
    const pane = view.activePane!
    const guard = dirtyGuard('a.md')
    editing.register(pane, guard)
    expect(await viewTabs.moveToTab(pane, target)).toBe(true)
    // Wie Vue: Das Feld hängt im alten Tab ab, ehe es im Ziel wieder aufgeht.
    unmount(pane, guard)
    expect(editing.asking).toBeUndefined()
    expect(viewTabs.frontTab!.id).toBe(target)
    expect(viewTabs.paneOfFile('a.md')).toBe(pane)
    expect(editing.hasUnsaved()).toBe(true)
    expect(editing.takeParked('a.md')).toMatchObject({ draft: 'a.md!', base: { text: 'a.md', hash: 'a.md' } })
    expect(guard.discardDraft).not.toHaveBeenCalled()
  })

  it('eine Datei allein fragt weiter mit ihrem Namen', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.md'))
    const pane = view.activePane!
    editing.register(pane, dirtyGuard('a.md'))
    const closing = view.navigate({ type: 'close-pane', pane })
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(editing.asking?.message).toBe('„a.md“ hat ungespeicherte Änderungen.')
    editing.asking!.resolve('cancel')
    expect(await closing).toBe(false)
  })

  it('hängt das alte Feld erst ab, wenn das neue schon steht (Umzug in einen montierten Tab), bekommt das neue den Entwurf', async () => {
    await viewTabs.showWorkspace()
    await viewOpen.open(file('a.md'))
    const pane = viewTabs.paneOfFile('a.md')!
    const old = dirtyGuard('a.md')
    editing.register(pane, old)
    const fresh = { ...dirtyGuard('a.md'), isDirty: () => received !== undefined }
    let received: unknown
    editing.register(pane, fresh)
    const stop = editing.adoptParked('a.md', (draft) => (received = draft))
    unmount(pane, old)
    expect(received).toMatchObject({ draft: 'a.md!', base: { text: 'a.md', hash: 'a.md' } })
    expect(editing.takeParked('a.md')).toBeUndefined()
    expect(editing.hasUnsaved([pane])).toBe(true)
    stop()
  })
})
