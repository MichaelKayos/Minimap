import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import { initialMemory } from '@src/shared/agent-inbox/view-memory'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import SettingsPage from '@src/renderer/src/components/frame/SettingsPage.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function page() {
  const result = mountWithApp(SettingsPage, { attach: true })
  mounted = result.wrapper
  result.api.answer(contract.inbox.updateView, () => true)
  await useViewStore().navigate([{ type: 'page', kind: 'settings' }])
  await flushPromises()
  return result
}

describe('Seite Einstellungen: Dieser Ordner (app-rahmen/75, Entscheidung 24)', () => {
  it('drei Verweise in dieser Reihenfolge, Wörter aus dem Katalog', async () => {
    const { wrapper } = await page()
    expect(wrapper.findAll('#settings-folder button').map((button) => button.text())).toEqual([
      'Inbox-Einstellungen',
      'Autopilot-Einstellungen',
      'Workflow konfigurieren'
    ])
  })

  it('„Inbox-Einstellungen“ öffnet die Seite Inbox auf dem Reiter Einstellungen', async () => {
    const { wrapper, api } = await page()
    await wrapper.get('[data-link="inbox"]').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('inbox')
    expect(api.inbox.updateView).toHaveBeenLastCalledWith({
      kind: 'preferences',
      value: { ...initialMemory().preferences, tab: 'settings' }
    })
  })

  it('der Autopilot öffnet seinen Dialog auf dem Reiter settings', async () => {
    const { wrapper } = await page()
    await wrapper.get('[data-link="autopilot"]').trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'autopilot', tab: 'settings' })
  })

  it('„Workflow konfigurieren“ öffnet das Feature Backlog und den Dialog, sobald die Konfiguration geladen ist', async () => {
    const { wrapper } = await page()
    expect(wrapper.get('[data-link="workflow"]').attributes('aria-haspopup')).toBe('dialog')
    await wrapper.get('[data-link="workflow"]').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('features')
    expect(useWorkflowDialogsStore().current).toBeUndefined()
    useWorkflowStateStore().config = {} as never
    await flushPromises()
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'config' })
  })

  it('mit schon geladener Konfiguration gleich der Dialog', async () => {
    const { wrapper } = await page()
    useWorkflowStateStore().config = {} as never
    await wrapper.get('[data-link="workflow"]').trigger('click')
    await flushPromises()
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'config' })
  })
})

describe('Seite Einstellungen: Sprung zu einer Gruppe (app-rahmen/75)', () => {
  it('rollt zur Gruppe und gibt ihrem h2 den Fokus; die Gruppe gilt als sichtbar', async () => {
    const { wrapper } = await page()
    const store = useSettingsPageStore()
    store.jumpTo('documents')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('#settings-documents-heading').element)
    expect(store.jump).toBeUndefined()
    expect(store.visible).toBe('documents')
  })

  it('das Rollen, das der Sprung selbst auslöst, lässt die Gruppe markiert; erst eigenes Rollen rechnet neu (app-rahmen/76)', async () => {
    const { wrapper } = await page()
    const store = useSettingsPageStore()
    store.jumpTo('providers')
    await flushPromises()
    // Ohne Layout (jsdom) liegen alle Abschnitte bei 0: Gerechnet wäre das die letzte Gruppe, wie ganz unten.
    await wrapper.get('.body').trigger('scroll')
    expect(store.visible).toBe('providers')
    // Rollt man selbst, wandert der Abschnitt des Sprungs; dann gilt wieder die Rechnung.
    const providers = wrapper.get('#settings-providers').element
    providers.getBoundingClientRect = () => ({ ...new DOMRect(0, -300, 100, 100), toJSON: () => ({}) })
    await wrapper.get('.body').trigger('scroll')
    // Die letzte Gruppe: seit erweiterungen/07 die Erweiterungen.
    expect(store.visible).toBe('extensions')
  })

  it('ein Sprung vor dem Erscheinen gilt, sobald die Seite steht', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useSettingsPageStore().jumpTo('folder')
    const { wrapper } = mountWithApp(SettingsPage, { attach: true, pinia })
    mounted = wrapper
    await flushPromises()
    expect(document.activeElement?.id).toBe('settings-folder-heading')
  })
})
