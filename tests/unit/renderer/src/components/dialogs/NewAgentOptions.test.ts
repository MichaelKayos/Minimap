import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { targets } from '@src/shared/provider-settings'
import { accountId } from '@src/shared/sessions/native-values'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { TemplateAgent } from '@src/shared/workflow/template-agent'
import NewAgentOptions from '@src/renderer/src/components/dialogs/NewAgentOptions.vue'

const config = {
  mode: 'configured',
  target: targets.chat,
  model: 'zweites',
  effort: 'low',
  profile: 'read-only'
} as const
const details: NativeCapabilities = {
  version: '2.0',
  models: [
    { id: 'erstes', efforts: [], defaultEffort: null },
    { id: 'zweites', efforts: ['low'], defaultEffort: 'low' }
  ],
  profiles: ['read-only'],
  features: { stream: 'confirmed', sandbox: 'confirmed' }
}
function setup(requirement: TemplateAgent, capabilities: NativeCapabilities = details) {
  return mountWithApp(NewAgentOptions, {
    props: { instanceId: targets.chat.instanceId, requirement },
    api: {
      native: {
        connection: async () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'test') }),
        capabilities: async () => ({ value: capabilities }),
        folders: async () => ({ value: [{ key: 'root', path: '/a', busy: false }] })
      }
    }
  })
}
it('hält die Modellwahl einer gültigen Vorlage fest', async () => {
  const { wrapper } = setup(config)
  await flushPromises()
  const model = wrapper.get<HTMLSelectElement>('select')
  expect(model.element.value).toBe('zweites')
  expect(model.element.disabled).toBe(true)
  expect(wrapper.vm.canStart).toBe(true)
  wrapper.unmount()
})
it('eine Vorlage erteilt keine Freigabe und schaltet die Shell nicht selbst ein', async () => {
  const { wrapper } = setup(
    { ...config, profile: 'approval' },
    {
      ...details,
      profiles: ['read-only', 'approval'],
      features: { ...details.features, 'file-approval': 'confirmed', 'command-approval': 'confirmed' }
    }
  )
  await flushPromises()
  const choice = wrapper.get<HTMLSelectElement>('.start-profile')
  expect(choice.element.value).toBe('read-only')
  expect(wrapper.vm.canStart).toBe(false)
  await choice.setValue('approval')
  expect(wrapper.vm.canStart).toBe(true)
  await choice.setValue('coding')
  expect(wrapper.text()).toContain('außerhalb des Arbeitsordners')
  await choice.setValue('read-only')
  expect(wrapper.vm.canStart).toBe(false)
  wrapper.unmount()
})
it('lässt bei portabler Lesevorlage das Modell wählbar', async () => {
  const { wrapper } = setup({ mode: 'portable', requires: ['read-only'] })
  await flushPromises()
  expect(wrapper.get<HTMLSelectElement>('select').element.disabled).toBe(false)
  expect(wrapper.vm.canStart).toBe(true)
  wrapper.unmount()
})
it.each([
  { name: 'Modell fehlt', rule: { ...config, model: 'anderes' }, data: details },
  { name: 'Aufwand fehlt', rule: { ...config, effort: 'high' }, data: details },
  { name: 'Sandbox fehlt', rule: config, data: { ...details, features: { stream: 'confirmed' as const } } },
  { name: 'Streaming fehlt', rule: config, data: { ...details, features: { sandbox: 'confirmed' as const } } },
  { name: 'keine Modelle', rule: config, data: { ...details, models: [] } }
])('sperrt den Auftrag vor dem Öffnen, wenn die Vorlage nicht passt ($name)', async ({ rule, data }) => {
  const { wrapper, api } = setup(rule, data)
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Die Vorlage erfordert')
  expect(wrapper.vm.canStart).toBe(false)
  await wrapper.vm.start('', 'Prüfen')
  expect(api.native.open).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('verweigert fehlende Lesegrenzen und prüft beim Wiederholen auch Ordner und Kontingent', async () => {
  const { wrapper, api } = setup(config, { ...details, profiles: ['approval'] })
  await flushPromises()
  expect(wrapper.vm.canStart).toBe(false)
  api.native.capabilities.mockResolvedValueOnce({ value: details })
  api.native.folders.mockResolvedValueOnce({ reason: 'missing-folder' })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.vm.canStart).toBe(false)
  api.native.capabilities.mockResolvedValueOnce({ reason: 'rate-limited' })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Kontingent')
  expect(api.native.open).not.toHaveBeenCalled()
  wrapper.unmount()
})
