import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { conversation } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import ProjectComposer from '@src/renderer/src/components/start/ProjectComposer.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'

const project = { name: 'Minimap', path: '/a' }
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const value = parse(conversation, {
  snapshot: {
    sessionId,
    phase: 'free',
    accountId: 'one',
    providerId: 'codex',
    threadId: sessionId,
    sequence: 0,
    lastRun: null
  },
  history: []
})
async function setup() {
  const result = mountWithApp(ProjectComposer, {
    props: { project },
    api: {
      providers: {
        preferences: async () => ({
          value: {
            primary: targets.chat,
            folder: null,
            last: null,
            direct: false,
            remember: false,
            disabled: [targets.claudeChat.instanceId],
            file: null,
            policy: null
          }
        }),
        targets: async () => [targets.chat, targets.claudeChat, targets.background]
      },
      native: {
        connection: async () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }),
        capabilities: async () => ({
          value: {
            version: '1',
            features: { stream: 'confirmed', sandbox: 'confirmed' },
            profiles: ['read-only'],
            models: [{ id: 'm', efforts: [], defaultEffort: null }]
          }
        }),
        folders: async () => ({
          value: [
            { key: 'root', path: '/a', busy: false },
            { key: 'b', path: '/b', busy: false }
          ]
        }),
        open: async () => ({ value }),
        start: async () => ({ value })
      }
    }
  })
  await flushPromises()
  await result.wrapper.get('textarea').setValue('Prüfen')
  return result
}
it('startet im gewählten Ordner einmal mit Lesezugriff und öffnet die Session', async () => {
  const { wrapper, api, pinia } = await setup()
  const show = vi.spyOn(useNewSessionStore(pinia), 'showAgent').mockImplementation(() => {})
  const agent = session({ id: sessionId, kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [agent] })
  expect(wrapper.findAll('select.provider option')).toHaveLength(1)
  await wrapper.get('select.folder').setValue('b')
  const form = wrapper.get('form')
  await Promise.all([form.trigger('submit'), form.trigger('submit')])
  await flushPromises()
  expect(api.native.open).toHaveBeenCalledWith({ providerId: targets.chat.instanceId, folder: 'b' })
  expect(api.native.start).toHaveBeenCalledOnce()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({ prompt: 'Prüfen', options: expect.objectContaining({ profile: 'read-only' }) })
  )
  expect(show).toHaveBeenCalledWith(agent)
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('')
  wrapper.unmount()
})
it('schließt beim Abschluss eines Starts keinen inzwischen geöffneten Dialog', async () => {
  const { wrapper, api, pinia } = await setup()
  const dialogs = useDialogsStore(pinia)
  const agent = session({ id: sessionId, kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockImplementationOnce(async () => {
    dialogs.show({ kind: 'new-session', preset: { name: '', prompt: 'Anderer Auftrag' } })
    return { revision: 1, sessions: [agent] }
  })
  const show = vi.spyOn(useNewSessionStore(pinia), 'showAgent').mockImplementation(() => {})
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(dialogs.open?.kind).toBe('new-session')
  expect(show).not.toHaveBeenCalled()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('')
  wrapper.unmount()
})
it('behält den Auftrag bei verweigertem Start und bietet den Dialog mit derselben Vorgabe an', async () => {
  const { wrapper, api, pinia } = await setup()
  const open = vi.spyOn(useNewSessionStore(pinia), 'openDialog').mockImplementation(() => {})
  api.native.open.mockResolvedValueOnce({ reason: 'expired' })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Prüfen')
  await wrapper.get('button.options').trigger('click')
  expect(open).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Prüfen', target: targets.chat }))
  wrapper.unmount()
})
it('holt nach fehlender Übersicht nur die angenommene Session nach', async () => {
  const { wrapper, api, pinia } = await setup()
  const show = vi.spyOn(useNewSessionStore(pinia), 'showAgent').mockImplementation(() => {})
  const agent = session({ id: sessionId, kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockRejectedValueOnce(new Error('IPC')).mockResolvedValue({ revision: 2, sessions: [agent] })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(show).not.toHaveBeenCalled()
  await wrapper.get('button.reopen').trigger('click')
  await flushPromises()
  expect(show).toHaveBeenCalledWith(agent)
  expect(api.native.start).toHaveBeenCalledOnce()
  wrapper.unmount()
})
