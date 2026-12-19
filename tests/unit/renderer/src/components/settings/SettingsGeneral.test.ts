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
    const boxes = wrapper.findAll<HTMLInputElement>('[aria-labelledby="settings-ribbon-areas"] input')
    expect(boxes).toHaveLength(8)
    expect(boxes[0]!.attributes('name')).toBe('ribbon-studio')
    const inbox = wrapper.get<HTMLInputElement>('input[name="ribbon-inbox"]')
    expect(inbox.element.checked).toBe(false)
    await inbox.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: [] })
    await wrapper.get('input[name="ribbon-studio"]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: ['studio'] })
    wrapper.unmount()
  })

  it('ein gemerktes „worktrees“ steht als Arbeitsstände an seiner Stelle; wieder eingeblendet bleibt kein Altwert (M15, 74)', async () => {
    const { wrapper, api } = mountWithApp(SettingsGeneral, {
      api: {
        settings: {
          all: () =>
            Promise.resolve({ ...settingDefaults(), ribbonOrder: ['worktrees', 'studio'], ribbonHidden: ['worktrees'] })
        }
      }
    })
    useSettingsStore().follow()
    await flushPromises()
    const boxes = wrapper.findAll<HTMLInputElement>('[aria-labelledby="settings-ribbon-areas"] input')
    expect(boxes.map((box) => box.attributes('name'))).toEqual([
      'ribbon-workContexts',
      'ribbon-studio',
      'ribbon-workspace',
      'ribbon-features',
      'ribbon-inbox',
      'ribbon-workflows',
      'ribbon-explorer',
      'ribbon-monitor'
    ])
    const contexts = wrapper.get<HTMLInputElement>('input[name="ribbon-workContexts"]')
    expect(contexts.element.checked).toBe(false)
    await contexts.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: [] })
    wrapper.unmount()
  })
})

describe('Einstellungen › Allgemein: Kontexthinweise (M15, D41)', () => {
  it('speichert nur eine aufsteigende Reihe zwischen 1 und 99 und zeigt sonst wieder den Wert', async () => {
    const { wrapper, api } = mountWithApp(SettingsGeneral)
    useSettingsStore().follow()
    await flushPromises()
    const field = (index: number) => wrapper.get<HTMLInputElement>(`input[name="context-threshold-${index}"]`)
    expect([0, 1, 2].map((index) => field(index).element.value)).toEqual(['70', '85', '95'])
    expect(wrapper.text()).toContain('Kontexthinweise')
    await field(0).setValue('60')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'contextThresholds', value: [60, 85, 95] })
    const calls = api.settings.set.mock.calls.length
    for (const value of ['96', '50', '100', '0', '72.5']) {
      await field(1).setValue(value)
      expect(field(1).element.value).toBe('85')
    }
    expect(api.settings.set).toHaveBeenCalledTimes(calls)
    wrapper.unmount()
  })
})
