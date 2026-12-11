import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorkspaceSwitcher from '@src/renderer/src/components/frame/WorkspaceSwitcher.vue'
import { workspaceShapes } from '@src/renderer/src/frame/workspace-switcher'
import { useViewStore } from '@src/renderer/src/stores/view'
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
  return { wrapper: new DOMWrapper(document.body), api }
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

  it('bietet bei zu kleiner Vorlage zuerst eine erneute Auswahl an', async () => {
    const { wrapper } = await setup()
    const main = useViewStore()
    await main.open({ kind: 'file', path: 'a.md' })
    await main.open({ kind: 'file', path: 'b.md' })
    const choice = wrapper.findAll('.workspace-row-choice').find((row) => row.text().includes(preset.name))
    await choice!.trigger('click')
    expect(wrapper.get('.workspace-apply .primary').text()).toBe('Andere Vorlage wählen …')
    expect(wrapper.get('.workspace-capacity-message').text()).toContain('2 belegt')
    await wrapper.get('.workspace-apply .primary').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(
      wrapper.findAll('.workspace-row-choice').find((row) => row.text().includes(preset.name))?.element
    )
    expect(main.arrangementPanes).toHaveLength(2)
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
})
