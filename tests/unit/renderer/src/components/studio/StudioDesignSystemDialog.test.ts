import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import StudioDesignSystemDialog from '@src/renderer/src/components/studio/StudioDesignSystemDialog.vue'
import {
  useStudioDesignSystemsStore,
  type DesignSystemDialogRequest
} from '@src/renderer/src/stores/studio-design-systems'
import { contract } from '@src/shared/contract'
import { emptyDesignSystems } from '@src/shared/studio/design-systems-model'
import { mountWithApp } from '@tests/unit/mount'

const ds = 'ds-01m9ka00000000000a'

function mountFor(request: Exclude<DesignSystemDialogRequest, { kind: 'delete' }>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useStudioDesignSystemsStore()
  store.snapshot = {
    ...emptyDesignSystems(2),
    systems: [{ id: ds, folder: `.minimap/studio/design-systems/${ds}`, name: 'Kundenportal', hasPreview: true }],
    unset: [{ path: 'DESIGN.md', name: 'Wurzel' }, { path: 'docs/DESIGN.md' }]
  }
  store.dialog = request
  // Nach dem Anlegen öffnet das Designsystem als Tab.
  const browser = {
    restore: async () => ({ tabs: [], active: 0, draft: null }),
    openTab: async () => ({ documentEpoch: 1 })
  }
  return {
    ...mountWithApp(StudioDesignSystemDialog, { props: { request }, pinia, attach: true, api: { browser } }),
    store
  }
}

const nameOf = (wrapper: ReturnType<typeof mountFor>['wrapper']) =>
  (wrapper.get('[data-design-name]').element as HTMLInputElement).value

describe('Designsystem importieren, duplizieren, einrichten (design-systems/06)', () => {
  it('Importieren: dieselbe Liste wie „Nicht eingerichtet“, Fokus auf der ersten Datei, Name aus dem Frontmatter', async () => {
    const { wrapper, api } = mountFor({ kind: 'add', from: 'import' })
    expect(wrapper.get('h1').text()).toBe('DESIGN.md importieren')
    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios.map((radio) => (radio.element as HTMLInputElement).value)).toEqual(['DESIGN.md', 'docs/DESIGN.md'])
    expect(radios[0]!.attributes('autofocus')).toBeDefined()
    expect((radios[0]!.element as HTMLInputElement).checked).toBe(true)
    expect(nameOf(wrapper)).toBe('Wurzel')
    await radios[1]!.setValue(true)
    expect(nameOf(wrapper)).toBe('')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await radios[0]!.setValue(true)
    api.answer(contract.studioDesignSystems.import, () => ({ ok: true }))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.import).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Wurzel', source: { project: 'DESIGN.md' } })
    )
  })

  it('„Andere Datei …“ nimmt die gewählte Datei mit ihrem Namen in die Liste; ein Grund steht als Wort', async () => {
    const { wrapper, api } = mountFor({ kind: 'add', from: 'import' })
    api.answer(contract.studioDesignSystems.chooseFile, () => ({ path: '/home/a/marke.md', name: 'Marke' }))
    await wrapper.get('[data-choose-file]').trigger('click')
    await flushPromises()
    const chosen = wrapper.findAll('input[type="radio"]').at(-1)!.element as HTMLInputElement
    expect(chosen.value).toBe('/home/a/marke.md')
    expect(chosen.checked).toBe(true)
    expect(nameOf(wrapper)).toBe('Marke')
    api.answer(contract.studioDesignSystems.import, () => ({ reason: 'too-large' }))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.import).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Marke', source: { chosen: '/home/a/marke.md' } })
    )
    expect(wrapper.get('[role="alert"]').text()).toBe('Datei zu groß')
  })

  it('Einrichten: „Am Ort verknüpfen“ vorgewählt und im Fokus, verknüpft nur; „Als Kopie importieren“ importiert', async () => {
    const { wrapper, api, store } = mountFor({ kind: 'setup', path: 'DESIGN.md' })
    expect(wrapper.text()).toContain('DESIGN.md einrichten')
    const link = wrapper.get('[data-mode="link"]')
    expect((link.element as HTMLInputElement).checked).toBe(true)
    expect(link.attributes('autofocus')).toBeDefined()
    expect(nameOf(wrapper)).toBe('Wurzel')
    api.answer(contract.studioDesignSystems.link, () => ({ ok: true }))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.link).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'DESIGN.md', name: 'Wurzel' })
    )
    expect(api.studioDesignSystems.import).not.toHaveBeenCalled()
    expect(store.dialog).toBeUndefined()

    const again = mountFor({ kind: 'setup', path: 'DESIGN.md' })
    await again.wrapper.get('[data-mode="import"]').setValue(true)
    again.api.answer(contract.studioDesignSystems.import, () => ({ ok: true }))
    await again.wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(again.api.studioDesignSystems.import).toHaveBeenCalledWith(
      expect.objectContaining({ source: { project: 'DESIGN.md' } })
    )
  })

  it('Duplizieren: „<Name> (Kopie)“ im Namensfeld, das den Fokus hat', async () => {
    const { wrapper, api } = mountFor({ kind: 'duplicate', id: ds })
    expect(wrapper.get('h1').text()).toBe('Designsystem duplizieren')
    expect(wrapper.text()).toContain('Kundenportal')
    expect(nameOf(wrapper)).toBe('Kundenportal (Kopie)')
    expect(wrapper.get('[data-design-name]').attributes('autofocus')).toBeDefined()
    api.answer(contract.studioDesignSystems.duplicate, () => ({ ok: true }))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.duplicate).toHaveBeenCalledWith(
      expect.objectContaining({ from: ds, name: 'Kundenportal (Kopie)' })
    )
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('Esc und „Abbrechen“ schließen, ohne etwas anzulegen', async () => {
    const { wrapper, api } = mountFor({ kind: 'duplicate', id: ds })
    await wrapper.findAll('.actions button')[0]!.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.text()).toContain('Esc')
    expect(api.studioDesignSystems.duplicate).not.toHaveBeenCalled()
  })
})
