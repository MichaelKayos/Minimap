import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { sid } from '@tests/fakes/session-id'
import { it, expect, vi } from 'vitest'
import { conversation } from '@src/shared/contract/native'
import { useNativeStartStore } from '@src/renderer/src/stores/native-start'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { targets } from '@src/shared/provider-settings'
import { accountId } from '@src/shared/sessions/native-values'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { TemplateAgent } from '@src/shared/workflow/template-agent'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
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
function setup(requirement?: TemplateAgent, capabilities: NativeCapabilities = details) {
  return mountWithApp(NewAgentOptions, {
    props: { instanceId: targets.chat.instanceId, requirement, allowRoles: !requirement },
    api: {
      native: {
        connection: async () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'test') }),
        capabilities: async () => ({ value: capabilities }),
        folders: async () => ({ value: [{ key: 'root', path: '/a', busy: false }] })
      }
    }
  })
}
it.each([
  ['chiefOfStaff', '', 'Chief of Staff', 'priorisiere'],
  ['orchestrator', 'Release', 'Release', 'Teilaufgaben']
])('startet %s mit Auftrag und unveränderten Rechten', async (role, name, title, instruction) => {
  const { wrapper, pinia } = setup()
  await flushPromises()
  const actions = useNativeStartStore(pinia)
  const value = parse(conversation, {
    history: [],
    snapshot: {
      sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
      providerId: targets.chat.instanceId,
      accountId: 'test',
      threadId: 'demo',
      phase: 'free',
      sequence: 0,
      lastRun: null
    }
  })
  vi.spyOn(actions, 'open').mockResolvedValue({ value })
  const rename = vi.spyOn(actions, 'rename').mockResolvedValue({ value: true })
  const start = vi.spyOn(actions, 'start').mockResolvedValue({ reason: 'busy' })
  const choice = wrapper.get<HTMLSelectElement>('select[name=default-agent]')
  expect(choice.element.value).toBe('')
  await choice.setValue(role)
  await wrapper.vm.start(name, 'Prüfe den Release')
  expect(rename).toHaveBeenCalledWith(value.snapshot.sessionId, title)
  expect(start.mock.calls[0]?.[2]).toContain(instruction)
  expect(start.mock.calls[0]?.[2]).toMatch(/\n\nPrüfe den Release$/)
  expect(start.mock.calls[0]?.[3].profile).toBe('read-only')
  wrapper.unmount()
})
it('ohne ersten Auftrag gilt die Wahl im Dialog für den Chat und ist noch zu sichern (remote-control/546)', async () => {
  const { wrapper, pinia } = setup()
  await flushPromises()
  const sessionId = sid('027b2e9a-bffc-4d8c-89e2-10665685212b')
  const snapshot = {
    ...{ sessionId, providerId: targets.chat.instanceId, accountId: 'test', threadId: 'demo' },
    ...{ phase: 'free', sequence: 0, lastRun: null }
  }
  const value = parse(conversation, { history: [], snapshot })
  vi.spyOn(useNativeStartStore(pinia), 'open').mockResolvedValue({ value })
  await wrapper.vm.start('', '')
  const chosen = { access: { profile: 'read-only' }, isChoiceUnsaved: true }
  expect(useNativeChatStore(pinia).draftFor(sessionId)).toMatchObject(chosen)
  wrapper.unmount()
})
it('hält die Modellwahl einer gültigen Vorlage fest', async () => {
  const { wrapper } = setup(config)
  await flushPromises()
  const model = wrapper.get<HTMLSelectElement>('select')
  expect(wrapper.find('[name=default-agent]').exists()).toBe(false)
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
it('ohne Inbox bietet die Rollenwahl die Rückfall-Vorgaben des Kerns an (erweiterungen/26, Offen 1 b)', async () => {
  const { wrapper } = setup()
  usePluginStates().setEnabled('inbox', false)
  await flushPromises()
  const options = wrapper.findAll('select[name=default-agent] option').map((option) => option.attributes('value'))
  expect(options).toEqual(['', 'chiefOfStaff', 'orchestrator'])
  wrapper.unmount()
})
