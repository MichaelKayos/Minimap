import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkspaceSwitcher from '@src/renderer/src/components/frame/WorkspaceSwitcher.vue'
import { workspaceShapes } from '@src/renderer/src/frame/workspace-switcher'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import { useWorkspaceSwitcherStore } from '@src/renderer/src/stores/workspace-switcher'
import { mountWithApp } from '@tests/unit/mount'

const presetId = '00000000-0000-4000-8000-000000000003'
const viewId = '00000000-0000-4000-8000-000000000004'
const preset = { id: presetId, name: 'Schneller Review', layout: workspaceShapes[0].layout }
const view = { id: viewId, name: 'Umsetzung', layout: workspaceShapes[1].layout }
let unmount: (() => void) | undefined
let origin: HTMLButtonElement | undefined

afterEach(() => {
  unmount?.()
  origin?.remove()
  unmount = undefined
  origin = undefined
})

async function setup() {
  const { wrapper, api } = mountWithApp(WorkspaceSwitcher, {
    props: { folderName: 'Nordlicht' },
    api: {
      app: {
        workspaceLibrary: () =>
          Promise.resolve({ ok: true, library: { active: null, draft: null, views: [view], presets: [preset] } }),
        changeWorkspace: () => Promise.resolve({ ok: true })
      }
    },
    attach: true,
    stubs: { teleport: false }
  })
  unmount = () => wrapper.unmount()
  const library = useWorkspaceLibraryStore()
  library.ready = true
  library.views = [view]
  origin = document.createElement('button')
  document.body.append(origin)
  origin.focus()
  useWorkspaceSwitcherStore().show(origin, 'end')
  await flushPromises()
  return { wrapper: new DOMWrapper(document.body), api, library }
}

function entry(wrapper: DOMWrapper<HTMLElement>, title: string, group?: 'presets') {
  const within = group ? `[aria-labelledby="workspace-${group}"] ` : ''
  return wrapper.findAll(`${within}.workspace-row-choice`).find((row) => row.get('strong').text() === title)!
}

async function submitName(wrapper: DOMWrapper<HTMLElement>, name: string): Promise<void> {
  await wrapper.get('.workspace-name input').setValue(name)
  await wrapper.get('.workspace-name form').trigger('submit')
  await flushPromises()
}

describe('Workspace-Umschalter (app-rahmen/60)', () => {
  it('filtert alle Gruppen und öffnet die Aktionen der hervorgehobenen Zeile', async () => {
    const { wrapper } = await setup()
    const search = wrapper.get('input[type="search"]')
    expect(document.activeElement).toBe(search.element)
    expect(wrapper.findAll('.workspace-row-choice[tabindex="0"]')).toHaveLength(1)
    await search.setValue('umSETZ')
    const row = wrapper.get('.workspace-row-choice')
    expect(row.text()).toContain('Umsetzung')
    expect(wrapper.get('[role="status"]').text()).toBe('1 Treffer')
    await search.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row.element)
    await row.trigger('keydown', { key: 'F10', shiftKey: true })
    await flushPromises()
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Umbenennen …',
      'Duplizieren …',
      'Löschen …'
    ])
    await wrapper.get('[role="menuitem"]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(document.activeElement).toBe(row.element)
    await row.trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(document.activeElement).toBe(origin)
  })

  it('übernimmt mehr Inhalte, als die Vorlage Plätze hat, in zusätzliche Felder', async () => {
    const { wrapper } = await setup()
    const main = useViewStore()
    const mainTabs = useViewTabsStore()
    const mainOpen = useViewOpenStore()
    const mainPanes = useViewPanesStore()
    await mainTabs.showWorkspace()
    await mainOpen.open({ kind: 'file', path: 'a.md' })
    await mainOpen.open({ kind: 'file', path: 'b.md' })
    const choice = wrapper.findAll('.workspace-row-choice').find((row) => row.text().includes(preset.name))
    await choice!.trigger('click')
    expect(wrapper.find('.workspace-capacity-message').exists()).toBe(false)
    expect(wrapper.get('.workspace-apply .primary').text()).toBe('Inhalte übernehmen')
    await wrapper.get('.workspace-apply .primary').trigger('click')
    await flushPromises()
    expect(mainPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'a.md' },
      { kind: 'file', path: 'b.md' }
    ])
    expect(main.arrangement?.durable).toBe(true)
  })

  it('speichert die gewählte Vorlagenform und fokussiert den Auslöser', async () => {
    const { wrapper, api } = await setup()
    await wrapper.get('.workspace-picker-actions button').trigger('click')
    expect(wrapper.get('.workspace-shape[aria-pressed="true"]').text()).toBe('Groß links')
    await wrapper.get('.workspace-name input').setValue('Viererform')
    await wrapper.findAll('.workspace-shape').at(-1)!.trigger('click')
    await wrapper.get('.workspace-name form').trigger('submit')
    await flushPromises()
    expect(api.app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'create-preset',
      preset: { id: expect.any(String), name: 'Viererform', layout: workspaceShapes[4].layout }
    })
    expect(document.activeElement).toBe(origin)
  })

  it('übernimmt das belegte Feld in eine Vorlage und behält es beim Abbruch ihres Ersetzens', async () => {
    const { wrapper, api, library } = await setup()
    const main = useViewStore()
    const mainTabs = useViewTabsStore()
    const mainOpen = useViewOpenStore()
    await mainTabs.showWorkspace()
    await mainOpen.open({ kind: 'file', path: 'arbeit.md' })
    const pane = main.activePane

    await entry(wrapper, preset.name, 'presets').trigger('click')
    expect(wrapper.get('.workspace-apply .primary').text()).toBe('Inhalte übernehmen')
    await wrapper.get('.workspace-apply .primary').trigger('click')
    await flushPromises()
    expect(main.activePane).toBe(pane)
    expect(main.activeFile).toBe('arbeit.md')
    expect(main.arrangement?.durable).toBe(true)
    expect(wrapper.find('.workspace-picker').exists()).toBe(false)
    expect(api.app.changeWorkspace.mock.calls.filter(([change]) => change.kind === 'open-draft')).toHaveLength(1)

    const currentDraft = library.draft
    useWorkspaceSwitcherStore().show(origin, 'end')
    await flushPromises()
    await entry(wrapper, preset.name, 'presets').trigger('click')
    await wrapper.get('.workspace-apply input[value="empty"]').setValue()
    await wrapper.get('.workspace-apply .primary').trigger('click')
    await flushPromises()

    const question = useEditingStore().asking!
    expect(question.message).toBe('Ungespeicherte Ansicht ersetzen?')
    expect(question.choices.map(({ id }) => id)).toEqual(['open', 'replace', 'cancel'])
    question.resolve('cancel')
    await flushPromises()
    expect(library.draft).toBe(currentDraft)
    expect(main.activePane).toBe(pane)
    expect(main.activeFile).toBe('arbeit.md')
    expect(api.app.changeWorkspace.mock.calls.filter(([change]) => change.kind === 'open-draft')).toHaveLength(1)
    expect(document.activeElement).toBe(origin)
  })

  it('zeigt einen Schreibfehler im wieder geöffneten Umschalter', async () => {
    const { wrapper, api } = await setup()
    api.app.changeWorkspace.mockResolvedValueOnce({ ok: false, reason: 'io' })

    await entry(wrapper, view.name).trigger('click')
    await flushPromises()

    expect(wrapper.get('.workspace-picker [role="alert"]').text()).toBe(
      'Die Anordnungen ließen sich nicht laden oder speichern.'
    )
    expect(document.activeElement).toBe(wrapper.get('.workspace-picker input[type="search"]').element)
  })

  it('benennt eine Ansicht um und legt eine Kopie an, ohne sie zu öffnen', async () => {
    const { wrapper, api, library } = await setup()
    await wrapper.get('button[aria-label="Aktionen für Umsetzung"]').trigger('click')
    await wrapper.get('[data-command="workspace-rename"]').trigger('click')
    expect((wrapper.get('.workspace-name input').element as HTMLInputElement).value).toBe(view.name)
    await submitName(wrapper, 'Lieferung')

    expect(api.app.changeWorkspace).toHaveBeenCalledWith({ kind: 'rename-view', id: viewId, name: 'Lieferung' })
    expect(library.views[0]?.name).toBe('Lieferung')
    useWorkspaceSwitcherStore().show(origin, 'end')
    await flushPromises()
    await wrapper.get('button[aria-label="Aktionen für Lieferung"]').trigger('click')
    await wrapper.get('[data-command="workspace-duplicate"]').trigger('click')
    expect((wrapper.get('.workspace-name input').element as HTMLInputElement).value).toBe('Lieferung · Kopie')
    await submitName(wrapper, 'Zweite Lieferung')

    expect(api.app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'create-view',
      activate: false,
      view: { id: expect.any(String), name: 'Zweite Lieferung', layout: view.layout }
    })
    expect(library.activeId).toBeNull()
  })

  it('verwirft die ungespeicherte Ansicht über ihr Menü, das nur „Löschen …“ anbietet', async () => {
    const { wrapper, api, library } = await setup()
    expect(await library.applyPreset(presetId, 'empty')).toEqual({ ok: true })
    const draft = library.draft!
    await flushPromises()
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(true)

    await wrapper.get(`button[aria-label="Aktionen für ${draft.name}"]`).trigger('click')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual(['Löschen …'])
    await wrapper.get('[data-command="workspace-remove"]').trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ destructive: true }))
    expect(api.app.changeWorkspace).toHaveBeenCalledWith({ kind: 'discard-draft', id: draft.id })
    expect(library.draft).toBeNull()
    expect(library.activeId).toBeNull()
  })

  it('speichert den Workspace mit Datei und Ordnerbezug als Ansicht', async () => {
    const { wrapper, api, library } = await setup()
    await useViewTabsStore().showWorkspace()
    await useViewOpenStore().open({ kind: 'file', path: 'prüfung.md' })
    await wrapper.findAll('.workspace-picker-actions button').at(-1)!.trigger('click')

    const preview = wrapper.get('.workspace-name-preview')
    expect(preview.text()).toContain('Workspace')
    expect(preview.text()).toContain('Ordner Nordlicht')
    expect(preview.text()).toContain('1 von 1 belegt')
    await submitName(wrapper, 'Prüfung')

    expect(api.app.changeWorkspace).toHaveBeenCalledWith({
      kind: 'create-view',
      view: {
        id: expect.any(String),
        name: 'Prüfung',
        layout: { root: { kind: 'pane', content: { kind: 'file', path: 'prüfung.md' } }, active: 0 }
      }
    })
    expect(library.activeName).toBe('Prüfung')
  })
})
