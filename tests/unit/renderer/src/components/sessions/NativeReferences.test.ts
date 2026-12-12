import { it, expect, vi, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { startFileDrag } from '@src/renderer/src/explorer/file-drag'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { sid } from '@tests/fakes/session-id'

const sessionId = sid('75cc9116-cc41-48df-a12e-8daf5cd164a1')
const initial = parse(conversation, {
  snapshot: {
    phase: 'free',
    sessionId,
    providerId: 'fake',
    accountId: 'user',
    threadId: 'thread',
    sequence: 0,
    lastRun: null
  },
  history: []
})
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})
async function setup() {
  const result = mountWithApp(NativeChat, {
    props: { sessionId, title: 'Test', cwd: '/root' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            profiles: ['read-only'],
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            features: { references: 'confirmed', attachments: 'confirmed', skills: 'confirmed' }
          }
        }),
        files: vi.fn().mockResolvedValue({ value: ['src/main.ts', 'src/index.ts', 'README.md'] }),
        skills: vi.fn().mockResolvedValue({ value: ['test', 'test-data'] }),
        start: vi.fn().mockResolvedValue({ reason: 'missing' })
      }
    }
  })
  useEnvironmentStore().environment = { name: 'Root', path: '/root' }
  mounted.push(result.wrapper)
  await flushPromises()
  const field = result.wrapper.get('textarea')
  async function type(text: string) {
    await field.setValue(text)
    field.element.setSelectionRange(text.length, text.length)
    await field.trigger('input')
    await flushPromises()
  }
  return { ...result, field, type }
}
it('ersetzt nur den aktiven Suchtext, filtert und schließt bei Escape ohne Senden', async () => {
  const { wrapper, api, field, type } = await setup()
  await type('Teste @src/')
  expect(wrapper.findAll('[role=option]')).toHaveLength(2)
  await field.trigger('keydown', { key: 'ArrowDown' })
  await field.trigger('keydown', { key: 'Enter' })
  expect(field.element.value).toBe('Teste ')
  expect(wrapper.text()).toContain('src/index.ts')
  await type('Teste @not-found')
  await field.trigger('keydown', { key: 'Enter' })
  expect(api.native.start).not.toHaveBeenCalled()
  await field.trigger('keydown', { key: 'Escape' })
  expect(field.element.value).toBe('Teste @not-found')
  await type('/test-d')
  await wrapper.get('[role=option]').trigger('click')
  expect(wrapper.text()).toContain('test-data')
  expect(api.native.start).not.toHaveBeenCalled()
  await type('Teste')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({
      references: [
        { kind: 'file', entry: 'src/index.ts' },
        { kind: 'skill', id: 'test-data' }
      ]
    })
  )
  expect(field.element.value).toBe('Teste')
  expect(wrapper.findAll('.remove-reference')).toHaveLength(2)
  expect(useNativeChatStore().draftFor(sid('other')).references).toEqual([])
})
it('nimmt interne Dateien nur einmal und liest externe Texte erst beim Senden', async () => {
  const { wrapper, api, field, type } = await setup()
  const data = new DataTransfer()
  startFileDrag(data, '@src/main.ts', 'src/main.ts')
  await wrapper.get('.history').trigger('drop', { dataTransfer: data })
  expect(wrapper.find('.remove-reference').exists()).toBe(false)
  for (let i = 0; i < 2; i++) await field.trigger('drop', { dataTransfer: data })
  expect(wrapper.findAll('.remove-reference')).toHaveLength(1)
  await wrapper.get('.remove-reference').trigger('click')
  const file = new File(['Text'], 'log.txt', { type: 'text/plain' })
  const read = vi.spyOn(file, 'arrayBuffer')
  await field.trigger('drop', { dataTransfer: { files: [file], types: ['Files'], getData: () => '' } })
  expect(read).not.toHaveBeenCalled()
  await type('Ansehen')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({ attachments: [{ name: 'log.txt', text: 'Text' }] })
  )
})

it('verweigert den gleichnamigen Dateipfad im anderen Worktree', async () => {
  const { wrapper, field } = await setup()
  await wrapper.setProps({ cwd: '/other' })
  const data = new DataTransfer()
  startFileDrag(data, '@src/main.ts', 'src/main.ts')
  await field.trigger('drop', { dataTransfer: data })
  expect(wrapper.find('.remove-reference').exists()).toBe(false)
  expect(wrapper.get('[role=alert]').text()).toContain('anderen Arbeitsordner')
})

it('lädt den Skill-Katalog nach einem Fehler beim nächsten Öffnen erneut', async () => {
  const { wrapper, api } = await setup()
  api.native.skills.mockResolvedValueOnce({ reason: 'connection-lost' })
  await wrapper.get('.skills').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('nicht verfügbar')
  await wrapper.get('.skills').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('[role=option]')).toHaveLength(2)
})
