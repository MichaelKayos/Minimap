import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { workspaceGeometry } from '@src/renderer/src/frame/layout-memory'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import type { WorkspaceLibrary, WorkspaceLibraryRead } from '@src/shared/contract/workspace-library'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import { legacyEntry } from '../../../builders'

const first = '00000000-0000-4000-8000-000000000001'
const second = '00000000-0000-4000-8000-000000000002'
const presetId = '00000000-0000-4000-8000-000000000003'

const file = (path: string): StoredLayout['root'] => ({ kind: 'pane', content: { kind: 'file', path } })
const row = (a: StoredLayout['root'], b: StoredLayout['root'], active = 1): StoredLayout => ({
  root: { kind: 'split', direction: 'row', children: [a, b], shares: [37, 63] },
  active
})
const geometry: StoredLayout = { ...row({ kind: 'pane' }, { kind: 'pane' }, 0), durable: true }
const unnamed: StoredLayout = { root: file('arbeit.md'), active: 0 }

async function setup(library: Partial<WorkspaceLibrary> = {}) {
  fakeApi().app.workspaceLibrary.mockResolvedValue({
    ok: true,
    library: { active: null, draft: null, presets: [], views: [], ...library }
  })
  fakeApi().app.layout.mockResolvedValue(legacyEntry(unnamed))
  fakeApi().app.missingFiles.mockResolvedValue([])
  fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
  useSessionsStore().sessions = []
  const workspace = useWorkspaceLibraryStore()
  const view = useViewStore()
  workspace.follow()
  await flushPromises()
  return { view, workspace }
}

beforeEach(() => setActivePinia(createPinia()))

describe('Gespeicherte Arbeitsansichten (app-rahmen/59)', () => {
  it('öffnet jede Ansicht als eigenen Tab, merkt Größe und aktives Feld in ihrem Tab und behält den unbenannten', async () => {
    const firstLayout = row(file('eins.md'), file('zwei.md'))
    const { workspace, view } = await setup({
      views: [
        { id: first, name: 'Eins', layout: firstLayout },
        { id: second, name: 'Zwei', layout: row(file('zwei.md'), file('drei.md'), 0) }
      ]
    })
    expect(view.view.kind).toBe('grid')
    await workspace.openView(first)
    useViewPanesStore().takeShares([], [25, 75])
    useViewPanesStore().activate(view.panes[0]?.id)
    const firstTab = useViewTabsStore().frontTab!.id
    expect(await workspace.openView(second)).toEqual({ ok: true })
    expect(useViewTabsStore().frontTab?.id).not.toBe(firstTab)
    expect(workspace.activeId).toBe(second)
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'update-view',
      id: first,
      layout: { ...firstLayout, active: 0, root: { ...firstLayout.root, shares: [25, 75] } }
    })
    const unnamedTab = useViewTabsStore().tabs.list.find(
      ({ kind, workspaceId }) => kind === 'workspace' && !workspaceId
    )!
    await useViewTabsStore().showTab(unnamedTab.id)
    expect(view.activeFile).toBe('arbeit.md')
    expect(workspace.activeId).toBeNull()
    await workspace.openView(first)
    expect(view.activeFile).toBe('eins.md')
    expect(view.arrangement?.root).toMatchObject({ shares: [25, 75] })
    expect(useViewTabsStore().tabs.list.map(({ workspaceId }) => workspaceId)).toEqual([
      undefined,
      first,
      second,
      undefined
    ])
  })

  it('behält fehlende Referenzen bei automatischem Merken und startet für sie keinen Prozess', async () => {
    const stale: StoredLayout = row(file('fehlt.md'), {
      kind: 'split',
      direction: 'column',
      children: [
        { kind: 'pane', content: { kind: 'session', id: sid('unbekannt'), reading: false } },
        { kind: 'pane', content: { kind: 'shell', shell: 'alt' } }
      ],
      shares: [50, 50]
    })
    const { workspace, view } = await setup({ views: [{ id: first, name: 'Fehlt', layout: stale }] })
    fakeApi().app.missingFiles.mockResolvedValue(['fehlt.md'])
    await workspace.openView(first)
    expect(view.panes).toHaveLength(3)
    expect(view.panes.every((pane) => !pane.content)).toBe(true)
    expect(view.terminalIds).toEqual([])
    expect(fakeApi().terminal.attach).not.toHaveBeenCalled()
    expect(fakeApi().shell.open).not.toHaveBeenCalled()
    useViewPanesStore().activate(view.panes[0]?.id)
    await flushPromises()
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'update-view',
      id: first,
      layout: { ...stale, active: 0 }
    })
  })

  it('übernimmt Inhalte in eine Vorlage, schützt den Entwurf und speichert eine eigene Ansicht', async () => {
    const { workspace, view } = await setup({ presets: [{ id: presetId, name: 'Vorlage', layout: geometry }] })
    await workspace.openView(null)
    const pane = view.activePane
    expect(await workspace.applyPreset(presetId, 'keep')).toEqual({ ok: true })
    expect(view.activePane).toBe(pane)
    expect(workspace.presetUsage(presetId)).toEqual({ capacity: 2, used: 1, replacesDraft: true })
    expect(await workspace.applyPreset(presetId, 'empty')).toEqual({ ok: false, reason: 'draft-exists' })
    expect(view.activeFile).toBe('arbeit.md')
    expect(await workspace.saveView('Review')).toEqual({ ok: true })
    expect(workspace.draft).toBeNull()
    expect(workspace.activeName).toBe('Review')
    expect(view.activePane).toBe(pane)
  })

  it('wartet mit der Auswahl auf den unabhängig geladenen unbenannten Stand', async () => {
    fakeApi().app.workspaceLibrary.mockResolvedValue({
      ok: true,
      library: { active: first, draft: null, presets: [], views: [{ id: first, name: 'Eins', layout: geometry }] }
    })
    let answer: (value: ReturnType<typeof legacyEntry>) => void = () => {}
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    fakeApi().app.missingFiles.mockResolvedValue([])
    fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
    useSessionsStore().sessions = []
    const workspace = useWorkspaceLibraryStore()
    workspace.follow()
    await flushPromises()
    expect(workspace.activeId).toBeNull() // Sein Tab kommt mit den gemerkten Tabs (app-rahmen/95).
    expect(workspace.ready).toBe(false)
    expect(await workspace.openView(first)).toEqual({ ok: false, reason: 'busy' })
    answer(legacyEntry(unnamed))
    await flushPromises()
    expect(await workspace.openView(first)).toEqual({ ok: true })
    expect(useViewTabsStore().frontTab?.workspaceId).toBe(first)
  })

  it('öffnet über die Workspace-Hauptaktion erst die geladene aktive Ansicht', async () => {
    let readLibrary: (value: WorkspaceLibraryRead) => void = () => {}
    let readUnnamed: (value: ReturnType<typeof legacyEntry>) => void = () => {}
    fakeApi().app.workspaceLibrary.mockReturnValue(new Promise((resolve) => (readLibrary = resolve)))
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (readUnnamed = resolve)))
    fakeApi().app.missingFiles.mockResolvedValue([])
    fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
    const workspace = useWorkspaceLibraryStore()
    const view = useViewStore()
    workspace.follow()
    const opening = workspace.openActive()
    await flushPromises()
    expect(view.arrangement).toBeUndefined()
    const namedLayout = { root: file('review.md'), active: 0 }
    readLibrary({
      ok: true,
      library: { active: first, presets: [], draft: null, views: [{ id: first, name: 'Review', layout: namedLayout }] }
    })
    readUnnamed(legacyEntry(unnamed))
    expect(await opening).toEqual({ ok: true })
    expect(view.activeFile).toBe('review.md')
    expect(useViewTabsStore().frontTab?.workspaceId).toBe(first)
    expect(await workspace.openView(null)).toEqual({ ok: true })
    expect(view.activeFile).toBe('review.md')
  })

  it('öffnet die unbenannte Anordnung trotz eines Fehlers der Session-Liste und behält ihre Referenz', async () => {
    const remembered = row(file('arbeit.md'), {
      kind: 'pane',
      content: { kind: 'session', id: sid('unbekannt'), reading: false }
    })
    fakeApi().app.workspaceLibrary.mockResolvedValue({
      ok: true,
      library: { active: null, presets: [], draft: null, views: [] }
    })
    fakeApi().app.layout.mockResolvedValue(legacyEntry(remembered))
    const workspace = useWorkspaceLibraryStore()
    const view = useViewStore()
    workspace.follow()
    const opening = workspace.openActive()
    await flushPromises()
    expect(view.arrangement).toBeUndefined()
    useSessionsStore().failure = { text: 'Sitzungen konnten nicht geladen werden', details: undefined }
    expect(await opening).toEqual({ ok: true })
    expect(view.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'arbeit.md' }, undefined])
    expect(view.panes[1]?.unresolved).toEqual({ kind: 'session', id: sid('unbekannt'), reading: false })
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it('wiederholt einen fehlgeschlagenen Vorlagenwechsel und speichert danach Änderungen am Entwurf', async () => {
    const previous = { id: first, name: 'Alt', presetId, initial: geometry, layout: geometry }
    const { workspace, view } = await setup({
      draft: previous,
      presets: [{ id: presetId, name: 'Vorlage', layout: geometry }]
    })
    await workspace.openActive()
    const change = fakeApi().app.changeWorkspace
    change.mockResolvedValueOnce({ ok: false, reason: 'io' })
    expect(await workspace.applyPreset(presetId, 'empty')).toEqual({ ok: false, reason: 'io' })
    const open = change.mock.lastCall?.[0]
    expect(open).toMatchObject({ kind: 'open-draft', previousId: previous.id })
    const next = workspace.draft!.id
    await view.navigate({ type: 'replace', pane: view.activePane!, content: { kind: 'file', path: 'neu.md' } })
    const edited = workspace.draft!.layout
    expect(await workspace.applyPreset(presetId, 'keep')).toEqual({ ok: true })
    expect(change.mock.calls.slice(-2).map(([change]) => change)).toEqual([
      open,
      { kind: 'update-draft', id: next, layout: edited }
    ])
    expect(workspace.activeId).toBe(next)
    expect(view.activeFile).toBe('neu.md')
  })

  it('wiederholt den Schreibvorgang beim Abbruch eines erneuten Öffnens nicht', async () => {
    const previous = { id: first, name: 'Alt', presetId, initial: geometry, layout: geometry }
    const { workspace, view } = await setup({
      draft: previous,
      presets: [{ id: presetId, name: 'Vorlage', layout: geometry }]
    })
    await workspace.openActive()
    const change = fakeApi().app.changeWorkspace
    change.mockResolvedValueOnce({ ok: false, reason: 'io' })
    await workspace.applyPreset(presetId, 'empty')
    const next = workspace.draft!.id
    await useViewTabsStore().newWorkspaceTab()
    useLeaveGuardsStore().registerLeaveGuard(
      view.activePane!,
      async () => false,
      () => true
    )
    const before = change.mock.calls.length
    expect(await workspace.openView(next)).toEqual({ ok: false, reason: 'cancelled' })
    expect(change.mock.calls).toHaveLength(before)
    expect(workspace.activeId).toBeNull()
    expect(useViewTabsStore().frontTab?.number).toBe(2)
  })

  it('öffnet eine bewusst geleerte Ansicht ohne ihre vorige Belegung', async () => {
    const { workspace, view } = await setup({
      views: [{ id: first, name: 'Eins', layout: { root: file('eins.md'), active: 0 } }]
    })
    await workspace.openView(first)
    // Das letzte Feld schließen leert den Workspace-Tab; Verlassen ließe ihn stehen (app-rahmen/92).
    await view.navigate({ type: 'close-pane', pane: view.activePane! })
    await useViewTabsStore().closeTab(useViewTabsStore().frontTab!.id)
    await workspace.openView(first)
    expect(view.panes.map(({ content }) => content)).toEqual([undefined])
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'update-view',
      id: first,
      layout: { root: { kind: 'pane' }, active: 0 }
    })
  })

  it('bestätigt einen fehlgeschlagenen Schreibvorgang nicht und lässt den Arbeitsstand aktiv', async () => {
    const { workspace } = await setup({
      active: first,
      views: [{ id: first, name: 'Eins', layout: row(file('eins.md'), file('zwei.md')) }]
    })
    await workspace.openView(first)
    useViewPanesStore().toggleMaximized()
    const zoom = useViewPanesStore().maximized
    expect(await workspace.openView(first)).toEqual({ ok: true })
    expect(useViewPanesStore().maximized).toBe(zoom)
    fakeApi().app.changeWorkspace.mockResolvedValueOnce({ ok: false, reason: 'io' })
    expect(await workspace.saveView('Neue Ansicht')).toEqual({ ok: false, reason: 'io' })
    expect(workspace.activeId).toBe(first)
    expect(workspace.views.map(({ name }) => name)).toEqual(['Eins'])
    expect(useViewPanesStore().maximized).toBe(zoom)
  })

  it('speichert und verwaltet Vorlagen ohne Belegung; eine Kopie der Ansicht bleibt inaktiv', async () => {
    const { workspace, view } = await setup()
    await workspace.openView(null)
    expect(await workspace.createPreset('Ein Feld', workspaceGeometry(view.arrangement!))).toEqual({ ok: true })
    const preset = workspace.presets[0]!
    expect(preset.layout).toEqual({ root: { kind: 'pane' }, active: 0, durable: true })
    expect(await workspace.editPreset(preset.id, 'Zwei Felder', geometry)).toEqual({ ok: true })
    expect(await workspace.duplicate('preset', preset.id, 'Kopie')).toEqual({ ok: true })
    expect(await workspace.remove('preset', preset.id)).toEqual({ ok: true })
    expect(workspace.presets.map(({ name }) => name)).toEqual(['Kopie'])

    await workspace.saveView('Original')
    const saved = workspace.activeId!
    expect(await workspace.rename('view', saved, 'Review')).toEqual({ ok: true })
    expect(await workspace.duplicate('view', saved, 'Kopie')).toEqual({ ok: true })
    expect(workspace.activeId).toBe(saved)
    expect(await workspace.remove('view', saved)).toEqual({ ok: true })
    expect(workspace.activeId).toBeNull()
    expect(workspace.views.map(({ name }) => name)).toEqual(['Kopie'])
    expect(view.activeFile).toBe('arbeit.md')
  })
})

describe('Die ungespeicherte Ansicht verwerfen', () => {
  it('lässt ihren Tab unbenannt offen, mit seinen Feldern, und löscht sie auf der Platte', async () => {
    const { workspace, view } = await setup({ presets: [{ id: presetId, name: 'Vorlage', layout: geometry }] })
    await workspace.openView(null)
    expect(await workspace.applyPreset(presetId, 'empty')).toEqual({ ok: true })
    const draft = workspace.draft!
    expect(workspace.activeId).toBe(draft.id)
    fakeApi().app.changeWorkspace.mockClear()

    expect(await workspace.remove('draft', draft.id)).toEqual({ ok: true })
    expect(workspace.draft).toBeNull()
    expect(workspace.activeId).toBeNull()
    expect(useViewTabsStore().frontTab).toMatchObject({ kind: 'workspace', number: 1 })
    expect(view.panes).toHaveLength(2)
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({ kind: 'discard-draft', id: draft.id })
    expect(await workspace.remove('draft', draft.id)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('behält den Entwurf, wenn das Löschen auf der Platte scheitert', async () => {
    const layout = { ...geometry, durable: true as const }
    const stored = { id: first, name: 'Vorlage', presetId, initial: geometry, layout }
    const { workspace } = await setup({ draft: stored })
    fakeApi().app.changeWorkspace.mockResolvedValueOnce({ ok: false, reason: 'io' })
    expect(await workspace.remove('draft', first)).toEqual({ ok: false, reason: 'io' })
    expect(workspace.draft?.id).toBe(first)
    expect(await workspace.remove('draft', first)).toEqual({ ok: true })
    expect(workspace.draft).toBeNull()
  })
})

describe('Workspace-Tabs und Bibliothek (app-rahmen/93)', () => {
  const eins = { root: file('eins.md'), active: 0 }
  const zwei = { root: file('zwei.md'), active: 0 }
  const views = [
    { id: first, name: 'Eins', layout: eins },
    { id: second, name: 'Zwei', layout: zwei }
  ]

  it('Wahl, Speichern und Öffnen ändern nur den vorderen Tab, keinen fremden Verlauf (app-rahmen/96)', async () => {
    const { workspace, view } = await setup({ views })
    // Je Wechsel: Jeder Tab außer dem vorderen blieb, wie er war.
    const ownTab: boolean[] = []
    view.onNavigated(({ tabs: { before, after } }) =>
      ownTab.push(after.list.every((tab) => tab.id === after.front || before.list.includes(tab)))
    )
    await workspace.openView(first)
    await workspace.openView(second)
    await useViewTabsStore().newWorkspaceTab()
    expect(await workspace.saveView('Drei')).toEqual({ ok: true })
    await workspace.openView(first)
    expect(ownTab.length > 0 && ownTab.every(Boolean)).toBe(true)
  })

  it('„+“ öffnet einen leeren, unbenannten Tab; „Als Workspace speichern …“ benennt ihn und nimmt ihn auf', async () => {
    const { workspace, view } = await setup()
    expect(await useViewTabsStore().newWorkspaceTab()).toBe(true)
    expect(useViewTabsStore().frontTab).toMatchObject({ kind: 'workspace', number: 2 })
    expect(view.panes.map(({ content }) => content)).toEqual([undefined])
    const tab = useViewTabsStore().frontTab!.id
    expect(await workspace.saveView('Neu', tab)).toEqual({ ok: true })
    const saved = workspace.views[0]!
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'create-view', view: expect.objectContaining({ name: 'Neu' }) })
    )
    expect(useViewTabsStore().frontTab).toMatchObject({ id: tab, workspaceId: saved.id })
    expect(useViewTabsStore().frontTab?.number).toBeUndefined()
    expect(workspace.activeId).toBe(saved.id)
  })

  it('speichert auch einen Tab, der nicht vorn steht, ohne ihn nach vorn zu holen', async () => {
    const { workspace } = await setup({ views })
    const unnamedTab = useViewTabsStore().tabs.list.find(({ kind }) => kind === 'workspace')!.id
    await workspace.openView(first)
    expect(await workspace.saveView('Arbeit', unnamedTab)).toEqual({ ok: true })
    expect(useViewTabsStore().frontTab?.workspaceId).toBe(first)
    expect(useViewTabsStore().tabs.list.find(({ id }) => id === unnamedTab)?.workspaceId).toBe(workspace.views[0]!.id)
  })

  it('merkt Änderungen je Tab: ein Feld im zweiten Tab schreibt in dessen Workspace, nicht in den ersten', async () => {
    const { workspace, view } = await setup({ views })
    await workspace.openView(first)
    await workspace.openView(second)
    const change = fakeApi().app.changeWorkspace
    change.mockClear()
    await view.navigate({ type: 'replace', pane: view.activePane!, content: { kind: 'file', path: 'neu.md' } })
    await flushPromises()
    expect(change).toHaveBeenCalledWith({
      kind: 'update-view',
      id: second,
      layout: { root: file('neu.md'), active: 0 }
    })
    expect(change.mock.calls.some(([one]) => 'id' in one && one.id === first)).toBe(false)
  })

  it('ein unbenannter Tab vorn merkt seine Anordnung weiter in layouts.json', async () => {
    const { workspace, view } = await setup({ views })
    await workspace.openView(first)
    await useViewTabsStore().newWorkspaceTab()
    fakeApi().app.setLayout.mockClear()
    await view.navigate({ type: 'replace', pane: view.activePane!, content: { kind: 'file', path: 'neu.md' } })
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenCalled()
    expect(workspace.activeId).toBeNull()
  })

  it('Schließen eines gespeicherten Tabs lässt ihn in der Bibliothek; erneutes Öffnen zeigt seinen letzten Stand', async () => {
    const { workspace, view } = await setup({ views })
    await workspace.openView(first)
    await view.navigate({ type: 'replace', pane: view.activePane!, content: { kind: 'file', path: 'neu.md' } })
    await flushPromises()
    expect(await useViewTabsStore().closeTab(useViewTabsStore().frontTab!.id)).toBe(true)
    expect(useViewTabsStore().tabOfWorkspace(first)).toBeUndefined()
    expect(workspace.views.map(({ id }) => id)).toEqual([first, second])
    expect(fakeApi().app.changeWorkspace).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'delete-view' }))
    await workspace.openView(first)
    expect(view.activeFile).toBe('neu.md')
  })

  it('Schließen eines unbenannten Tabs verwirft seine Anordnung', async () => {
    const { view } = await setup()
    const unnamedTab = useViewTabsStore().tabs.list.find(({ kind }) => kind === 'workspace')!.id
    expect(await useViewTabsStore().closeTab(unnamedTab)).toBe(true)
    expect(view.arrangement).toBeUndefined()
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith(null)
  })

  it('Schließen fragt wegen Ungespeichertem auch in einem Tab, der nicht vorn steht; Abbrechen lässt ihn offen', async () => {
    const { workspace, view } = await setup({ views })
    await workspace.openView(first)
    const tab = useViewTabsStore().frontTab!.id
    const pane = view.activePane!
    await workspace.openView(second)
    expect(useViewTabsStore().mountedTabs.map(({ id }) => id)).not.toContain(tab)
    const ask = vi.fn(async () => false)
    useLeaveGuardsStore().registerLeaveGuard(pane, ask, () => true)
    expect(await useViewTabsStore().closeTab(tab)).toBe(false)
    expect(ask).toHaveBeenCalled()
    expect(useViewTabsStore().tabOfWorkspace(first)?.id).toBe(tab)
    ask.mockResolvedValue(true)
    expect(await useViewTabsStore().closeTab(tab)).toBe(true)
    expect(useViewTabsStore().tabOfWorkspace(first)).toBeUndefined()
  })

  it('Löschen eines offenen Workspace lässt seinen Tab unbenannt offen; Umbenennen ändert nur den Namen', async () => {
    const { workspace, view } = await setup({ views })
    await workspace.openView(first)
    expect(await workspace.rename('view', first, 'Erster')).toEqual({ ok: true })
    expect(useViewTabsStore().frontTab?.workspaceId).toBe(first)
    expect(workspace.activeName).toBe('Erster')
    expect(await workspace.duplicate('view', first, 'Kopie')).toEqual({ ok: true })
    expect(useViewTabsStore().tabs.list.filter(({ kind }) => kind === 'workspace')).toHaveLength(2)
    expect(await workspace.remove('view', first)).toEqual({ ok: true })
    expect(useViewTabsStore().frontTab).toMatchObject({ kind: 'workspace', number: 2 })
    expect(useViewTabsStore().frontTab?.workspaceId).toBeUndefined()
    expect(view.activeFile).toBe('eins.md')
  })
})
