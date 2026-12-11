import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { workspaceGeometry } from '@src/renderer/src/frame/layout-memory'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import type { WorkspaceLibrary, WorkspaceLibraryRead } from '@src/shared/contract/workspace-library'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'

const first = '00000000-0000-4000-8000-000000000001'
const second = '00000000-0000-4000-8000-000000000002'
const presetId = '00000000-0000-4000-8000-000000000003'

const file = (path: string): StoredLayout['root'] => ({ kind: 'pane', content: { kind: 'file', path } })
const row = (a: StoredLayout['root'], b: StoredLayout['root'], active = 1): StoredLayout => ({
  root: { kind: 'split', direction: 'row', children: [a, b], shares: [37, 63] },
  active
})
const geometry: StoredLayout = { ...row({ kind: 'pane' }, { kind: 'pane' }, 0), fixed: true }
const unnamed: StoredLayout = { root: file('arbeit.md'), active: 0 }

async function setup(library: Partial<WorkspaceLibrary> = {}) {
  fakeApi().app.workspaceLibrary.mockResolvedValue({
    ok: true,
    library: { active: null, draft: null, presets: [], views: [], ...library }
  })
  fakeApi().app.layout.mockResolvedValue({ layout: unnamed, missing: [] })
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
  it('merkt Größe und aktives Feld nur in der verlassenen Ansicht und behält die unbenannte Arbeit', async () => {
    const firstLayout = row(file('eins.md'), file('zwei.md'))
    const { workspace, view } = await setup({
      active: first,
      views: [
        { id: first, name: 'Eins', layout: firstLayout },
        { id: second, name: 'Zwei', layout: row(file('zwei.md'), file('drei.md'), 0) }
      ]
    })
    expect(view.view.kind).toBe('grid')
    await workspace.openView(first)
    const kept = view.activePane
    view.takeShares([], [25, 75])
    view.activate(view.panes[0]?.id)
    expect(await workspace.openView(second)).toEqual({ ok: true })
    expect(view.activePane).toBe(kept)
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'update-view',
      id: first,
      layout: { ...firstLayout, active: 0, root: { ...firstLayout.root, shares: [25, 75] } }
    })
    await workspace.openView(null)
    expect(view.activeFile).toBe('arbeit.md')
    await workspace.openView(first)
    expect(view.activeFile).toBe('eins.md')
    expect(view.arrangement?.root).toMatchObject({ shares: [25, 75] })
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
    view.activate(view.panes[0]?.id)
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
    expect(workspace.presetUsage(presetId)).toEqual({ capacity: 2, used: 1, fits: true, replacesDraft: true })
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
    let answer: (value: { layout: StoredLayout; missing: string[] }) => void = () => {}
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    fakeApi().app.missingFiles.mockResolvedValue([])
    fakeApi().app.changeWorkspace.mockResolvedValue({ ok: true })
    useSessionsStore().sessions = []
    const workspace = useWorkspaceLibraryStore()
    const view = useViewStore()
    workspace.follow()
    await flushPromises()
    expect(workspace.activeId).toBe(first)
    expect(workspace.ready).toBe(false)
    expect(await workspace.openView(null)).toEqual({ ok: false, reason: 'busy' })
    answer({ layout: unnamed, missing: [] })
    await flushPromises()
    expect(await workspace.openView(null)).toEqual({ ok: true })
    expect(view.activeFile).toBe('arbeit.md')
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it('öffnet über die Workspace-Hauptaktion erst die geladene aktive Ansicht', async () => {
    let readLibrary: (value: WorkspaceLibraryRead) => void = () => {}
    let readUnnamed: (value: { layout: StoredLayout; missing: string[] }) => void = () => {}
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
    readUnnamed({ layout: unnamed, missing: [] })
    expect(await opening).toEqual({ ok: true })
    expect(view.activeFile).toBe('review.md')
    expect(await workspace.openView(null)).toEqual({ ok: true })
    expect(view.activeFile).toBe('arbeit.md')
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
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
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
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
    await workspace.openView(null)
    useLeaveGuardsStore().registerLeaveGuard(
      view.activePane!,
      async () => false,
      () => true
    )
    const before = change.mock.calls.length
    expect(await workspace.openView(next)).toEqual({ ok: false, reason: 'cancelled' })
    expect(change.mock.calls).toHaveLength(before)
    expect(workspace.activeId).toBeNull()
    expect(view.activeFile).toBe('arbeit.md')
  })

  it('öffnet eine bewusst geleerte Ansicht ohne ihre vorige Belegung', async () => {
    const { workspace, view } = await setup({
      views: [{ id: first, name: 'Eins', layout: { root: file('eins.md'), active: 0 } }]
    })
    await workspace.openView(first)
    await view.navigate({ type: 'leave' })
    await workspace.openView(null)
    await workspace.openView(first)
    expect(view.panes.map(({ content }) => content)).toEqual([undefined])
    expect(fakeApi().app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'update-view',
      id: first,
      layout: { root: { kind: 'pane' }, active: 0 }
    })
  })

  it('bestätigt einen fehlgeschlagenen Schreibvorgang nicht und lässt den Arbeitsstand aktiv', async () => {
    const { workspace, view } = await setup({
      active: first,
      views: [{ id: first, name: 'Eins', layout: row(file('eins.md'), file('zwei.md')) }]
    })
    await workspace.openView(first)
    view.toggleMaximized()
    const zoom = view.maximized
    expect(await workspace.openView(first)).toEqual({ ok: true })
    expect(view.maximized).toBe(zoom)
    fakeApi().app.changeWorkspace.mockResolvedValueOnce({ ok: false, reason: 'io' })
    expect(await workspace.saveView('Neue Ansicht')).toEqual({ ok: false, reason: 'io' })
    expect(workspace.activeId).toBe(first)
    expect(workspace.views.map(({ name }) => name)).toEqual(['Eins'])
    expect(view.maximized).toBe(zoom)
  })

  it('speichert und verwaltet Vorlagen ohne Belegung; eine Kopie der Ansicht bleibt inaktiv', async () => {
    const { workspace, view } = await setup()
    await workspace.openView(null)
    expect(await workspace.createPreset('Ein Feld', workspaceGeometry(view.arrangement!))).toEqual({ ok: true })
    const preset = workspace.presets[0]!
    expect(preset.layout).toEqual({ root: { kind: 'pane' }, active: 0, fixed: true })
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

describe('Vorlagen in mehreren Ordnerfenstern (app-rahmen/60)', () => {
  it('lädt Vorlagen erneut, ohne die Ansichten oder die aktive ID zu ändern', async () => {
    const saved = { id: first, name: 'Erste Ansicht', layout: unnamed }
    const template = { id: presetId, name: 'In anderem Fenster gespeichert', layout: geometry }
    const { workspace } = await setup({ active: first, views: [saved] })
    fakeApi().app.workspaceLibrary.mockResolvedValue({
      ok: true,
      library: { active: null, draft: null, views: [], presets: [template] }
    })
    await workspace.refreshPresets()
    expect(workspace.presets).toEqual([template])
    expect(workspace.views).toEqual([saved])
    expect(workspace.activeId).toBe(first)
  })

  it('ignoriert eine verspätete Antwort nach einem lokalen Speichern', async () => {
    const { workspace } = await setup()
    type Reading = Awaited<ReturnType<ReturnType<typeof fakeApi>['app']['workspaceLibrary']>>
    let respond: (reading: Reading) => void = () => {}
    fakeApi().app.workspaceLibrary.mockReturnValue(new Promise((resolve) => (respond = resolve)))
    const stale = workspace.refreshPresets()
    expect(await workspace.createPreset('Neue Vorlage', geometry)).toEqual({ ok: true })
    respond({ ok: true, library: { active: null, draft: null, views: [], presets: [] } })
    await stale
    expect(workspace.presets.map(({ name }) => name)).toEqual(['Neue Vorlage'])
  })
})
