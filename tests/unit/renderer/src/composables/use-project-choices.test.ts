import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { expect, it, vi } from 'vitest'
import { useProjectChoices } from '@src/renderer/src/composables/use-project-choices'
import { app } from '@src/shared/contract/app'
import { extensionApi } from '@src/shared/contract/extension-api'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

type Read = { text: string; version: string } | { reason: 'missing' }

async function labels(event: string, reply: Read) {
  const api = createFakeApi()
  const read = vi.fn(() => reply)
  api.answer(app.environment, () => ({ path: '/projekt', name: 'projekt' }))
  api.answer(extensionApi.readFile, read)
  const Probe = defineComponent(() => {
    const project = useProjectChoices(() => event)
    return () => h('p', (project.value.labels ?? []).map(({ value }) => value).join(' '))
  })
  const { wrapper } = mountWithApp(Probe, { api })
  await flushPromises()
  return { text: wrapper.text(), read }
}

it('bietet die Labels aus .minimap/pr-labels.json an, wenn das Ereignis nach einem fragt (workflows/76)', async () => {
  const text = JSON.stringify([{ name: 'ready-for-dev', color: '0E8A16' }, { name: 'done' }])
  const found = await labels('pull-requests.label-added', { text, version: '1' })
  expect(found.text).toBe('done ready-for-dev')
  expect(found.read).toHaveBeenCalledWith({ environment: '/projekt', entry: '.minimap/pr-labels.json' })
  expect((await labels('ticket.moved', { text, version: '1' })).read).not.toHaveBeenCalled()
})

it.each<Read>([{ reason: 'missing' }, { text: '{"name":', version: '1' }])(
  'bietet ohne lesbare Datei keine zusätzlichen Labels: %j',
  async (reply) => {
    expect((await labels('pull-requests.label-added', reply)).text).toBe('')
  }
)
