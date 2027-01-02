/** Prüft die Schnellaktionen für zuletzt verwendete Cloud-Kennungen im Dialog „Neue Session“. */
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { deferred } from '@tests/support/deferred'
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { mountDialog } from './new-session-dialog-fakes'

type Action = 'codex-status' | 'codex-diff' | 'claude-attach'

function project() {
  const pinia = createPinia()
  const spy = () => vi.spyOn(useShellsStore(pinia), 'startAgent').mockResolvedValue({ value: true })
  let start: ReturnType<typeof spy> | undefined
  const writeText = vi.fn(async () => ({ ok: true }))
  const api = { app: { environment: async () => ({ name: 'Projekt', path: '/repo' }) }, clipboard: { writeText } }

  async function open(kind: Action) {
    const { wrapper } = await mountDialog(undefined, api, pinia)
    start ??= spy()
    await wrapper.get('button.open-cloud').trigger('click')
    const cloud = wrapper.get('.cloud-session')
    expect(cloud.find('.cloud-recent').exists()).toBe(false)
    await cloud.get('select').setValue(kind)
    await flushPromises()
    const field = cloud.get('input')
    async function submit(id: string) {
      await field.setValue(id)
      await cloud.get('button.primary').trigger('click')
      await flushPromises()
    }
    return { wrapper, cloud, field, send: start, submit }
  }

  async function remember(kind: Action, id: string) {
    const { wrapper, submit } = await open(kind)
    await submit(id)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.unmount()
  }

  return { open, remember, writeText, pinia }
}

it('teilt die letzte Kennung zwischen Status und Diff und übernimmt eine ältere nur ins Feld', async () => {
  const { open, remember, writeText } = project()
  await remember('codex-status', 'task_1')
  await remember('codex-diff', 'task_2')
  const { wrapper, cloud, field, send } = await open('codex-status')
  expect(field.element.value).toBe('task_2')
  const recent = cloud.get('.cloud-recent')
  const picks = recent.findAll('.cloud-pick')
  expect(picks.map((button) => button.text())).toEqual(['task_2', 'task_1'])
  await recent.findAll('.cloud-copy')[1]!.trigger('click')
  expect(writeText).toHaveBeenCalledExactlyOnceWith('task_1')
  expect(field.element.value).toBe('task_2')
  await picks[1]!.trigger('click')
  expect(field.element.value).toBe('task_1')
  await recent.get('.cloud-forget').trigger('click')
  expect(field.element.value).toBe('task_1')
  expect(recent.get('.cloud-pick').text()).toBe('task_1')
  await recent.get('.cloud-forget').trigger('click')
  expect(field.element.value).toBe('')
  expect(cloud.find('.cloud-recent').exists()).toBe(false)
  expect(cloud.get('button.primary').attributes('disabled')).toBeDefined()
  expect(send).toHaveBeenCalledTimes(2)
  expect(wrapper.emitted('cancel')).toBeUndefined()
  wrapper.unmount()

  const reopened = await open('codex-diff')
  expect(reopened.field.element.value).toBe('')
  expect(reopened.cloud.find('.cloud-recent').exists()).toBe(false)
  reopened.wrapper.unmount()
})

it('zeigt und kopiert nur die Claude-Kennung und blendet die Liste für neue Aufträge aus', async () => {
  const { open, remember, writeText } = project()
  await remember('codex-status', 'task_7')
  await remember('claude-attach', 'https://claude.ai/code/session_test')
  const { wrapper, cloud, field, send } = await open('claude-attach')
  expect(field.element.value).toBe('session_test')
  expect(cloud.get('.cloud-recent .cloud-pick').text()).toBe('session_test')
  await cloud.get('.cloud-copy').trigger('click')
  expect(writeText).toHaveBeenCalledExactlyOnceWith('session_test')
  await cloud.get('select').setValue('claude-start')
  expect(cloud.find('.cloud-recent').exists()).toBe(false)
  await cloud.get('select').setValue('codex-diff')
  expect(cloud.get('input').element.value).toBe('task_7')
  expect(send).toHaveBeenCalledTimes(2)
  wrapper.unmount()
})

it.each(['unavailable', 'unknown', 'rejected'] as const)('merkt nach %s keine Kennung vor', async (reason) => {
  const { open, remember } = project()
  await remember('codex-status', 'task_1')
  const { wrapper, send, submit } = await open('codex-diff')
  if (reason === 'rejected') send.mockRejectedValueOnce(new Error('IPC'))
  else send.mockResolvedValueOnce({ reason })
  await submit('task_2')
  expect(wrapper.emitted('cancel')).toBeUndefined()
  wrapper.unmount()

  const reopened = await open('codex-status')
  expect(reopened.field.element.value).toBe('task_1')
  expect(reopened.cloud.findAll('.cloud-pick')).toHaveLength(1)
  expect(send).toHaveBeenCalledTimes(2)
  reopened.wrapper.unmount()
})

it('entfernt die Meldung über einen Kopierfehler mit dem Ziel und lässt das andere Ziel ausgewählt', async () => {
  const { open, remember, writeText } = project()
  await remember('codex-status', 'task_old')
  await remember('codex-status', 'task_new')
  const { wrapper, cloud, send } = await open('codex-diff')
  writeText.mockResolvedValueOnce({ ok: false })
  await cloud.findAll('.cloud-copy')[1]!.trigger('click')
  await flushPromises()
  expect(cloud.get('.cloud-recent [role="alert"]').text()).not.toBe('')
  await cloud.findAll('.cloud-forget')[1]!.trigger('click')
  expect(cloud.find('[role="alert"]').exists()).toBe(false)
  expect(cloud.get('.cloud-pick[aria-current="true"]').text()).toBe('task_new')
  expect(send).toHaveBeenCalledTimes(2)
  wrapper.unmount()
})

it('zeigt eine verspätete Kopierantwort nach einem Anbieterwechsel nicht mehr an', async () => {
  const { open, remember, writeText } = project()
  await remember('codex-diff', 'task_1')
  await remember('claude-attach', 'cse_2')
  const { wrapper, cloud, send } = await open('claude-attach')
  const response = deferred<{ ok: boolean }>()
  writeText.mockReturnValueOnce(response.promise)
  await cloud.get('.cloud-copy').trigger('click')
  await cloud.get('select').setValue('codex-status')
  response.resolve({ ok: false })
  await flushPromises()
  expect(cloud.find('[role="alert"]').exists()).toBe(false)
  expect(cloud.get('input').element.value).toBe('task_1')
  expect(send).toHaveBeenCalledTimes(2)
  wrapper.unmount()
})

it('entfernt die bisherige Kennung beim Projektwechsel aus dem offenen Dialog', async () => {
  const { open, remember, pinia } = project()
  await remember('codex-status', 'task_old')
  const { wrapper, field, send } = await open('codex-diff')
  expect(field.element.value).toBe('task_old')
  useEnvironmentStore(pinia).environment = { name: 'Projekt', path: '/neu' }
  await flushPromises()
  const next = wrapper.get('.cloud-session')
  await next.get('select').setValue('codex-diff')
  expect(next.get('input').element.value).toBe('')
  expect(next.find('.cloud-recent').exists()).toBe(false)
  expect(send).toHaveBeenCalledTimes(1)
  wrapper.unmount()
})
