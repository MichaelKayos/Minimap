import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SettingsGeneral from '@src/renderer/src/components/settings/SettingsGeneral.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { settingDefaults } from '@src/shared/settings'

describe('Einstellungen › Allgemein: Bereiche in der Leiste (app-rahmen/77)', () => {
  it('zeigt die Bereiche in ihrer Reihenfolge und blendet sie ein und aus', async () => {
    const { wrapper, api } = mountWithApp(SettingsGeneral, {
      api: {
        settings: {
          all: () => Promise.resolve({ ...settingDefaults(), ribbonOrder: ['studio'], ribbonHidden: ['inbox'] })
        }
      }
    })
    useSettingsStore().follow()
    await flushPromises()
    const boxes = wrapper.findAll<HTMLInputElement>('[role="group"] input')
    expect(boxes).toHaveLength(7)
    expect(boxes[0]!.attributes('name')).toBe('ribbon-studio')
    const inbox = wrapper.get<HTMLInputElement>('input[name="ribbon-inbox"]')
    expect(inbox.element.checked).toBe(false)
    await inbox.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: [] })
    await wrapper.get('input[name="ribbon-studio"]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: ['studio'] })
    wrapper.unmount()
  })
})
