/**
 * Aktivierung der Entscheidungen in diesem Ordner (agent-driven-interactions/10), die Zeile des Abschnitts
 * „Entscheidungen“ der Seite Einstellungen. Wahl mit drei Werten, Zustand als Wort, gesperrt ohne Fähigkeit.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import InteractionsFolderSetting from '@src/renderer/src/components/interactions/InteractionsFolderSetting.vue'
import { interactionAccess, type InteractionAccessState } from '@src/shared/contract/interaction-access'
import { native } from '@src/shared/contract/native'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const base: InteractionAccessState = {
  choice: 'default',
  globalDefault: false,
  active: false,
  source: 'default',
  available: true
}

function capabilities(interactions: 'confirmed' | 'unconfirmed' | 'unsupported') {
  return { value: { version: '2.1.353', models: [], profiles: ['read-only' as const], features: { interactions } } }
}

function mountSetting(support: 'confirmed' | 'unconfirmed' | 'unsupported', state = base) {
  const api = createFakeApi()
  let current = state
  const chosen: string[] = []
  api.answer(interactionAccess.state, () => current)
  api.answer(interactionAccess.choose, ({ choice }) => {
    chosen.push(choice)
    current = { ...current, choice, active: choice === 'on', source: choice === 'default' ? 'default' : 'environment' }
    return current
  })
  api.answer(native.capabilities, () => capabilities(support))
  const { wrapper } = mountWithApp(InteractionsFolderSetting, { api })
  return { wrapper, api, chosen, set: (next: InteractionAccessState) => (current = next) }
}

describe('Entscheidungen in diesem Ordner', () => {
  it('zeigt die Vorgabe mit ihrem Wert und den Zustand als Wort; Ein schaltet für diesen Ordner ein', async () => {
    const { wrapper, chosen } = mountSetting('unconfirmed')
    await flushPromises()
    const select = wrapper.get<HTMLSelectElement>('select[name="interactions-folder"]')
    expect(select.findAll('option').map((one) => one.text())).toEqual(['Wie für alle Ordner (aus)', 'Ein', 'Aus'])
    expect(wrapper.get('[role="status"]').text()).toBe('Inaktiv')
    await select.setValue('on')
    await flushPromises()
    expect(chosen).toEqual(['on'])
    expect(wrapper.get('[role="status"]').text()).toBe('Aktiv')
    wrapper.unmount()
  })

  it('liest nach `interaction-access.changed` neu, etwa wenn die Vorgabe für alle Ordner wechselt', async () => {
    const { wrapper, api, set } = mountSetting('confirmed')
    await flushPromises()
    set({ ...base, globalDefault: true, active: true })
    api.emitEvent('interactions.access-changed', {})
    await flushPromises()
    expect(wrapper.get('option[value="default"]').text()).toBe('Wie für alle Ordner (ein)')
    expect(wrapper.get('[role="status"]').text()).toBe('Aktiv')
    wrapper.unmount()
  })

  it('ohne Fähigkeit der CLI „Nicht unterstützt“: Ausschalten geht, Einschalten nicht', async () => {
    const { wrapper, chosen } = mountSetting('unsupported', {
      ...base,
      choice: 'on',
      active: true,
      source: 'environment'
    })
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe('Nicht unterstützt')
    expect(wrapper.get('select').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('option[value="off"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('option[value="default"]').attributes('disabled')).toBeDefined()
    await wrapper.get('select').setValue('off')
    await flushPromises()
    expect(chosen).toEqual(['off'])
    wrapper.unmount()
  })

  it('ohne Server in diesem Build ganz gesperrt', async () => {
    const { wrapper } = mountSetting('confirmed', { ...base, available: false })
    await flushPromises()
    expect(wrapper.get('select').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[role="status"]').text()).toBe('Nicht unterstützt')
    wrapper.unmount()
  })
})
