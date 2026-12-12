import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const run = { sessionId, runId: 'run' }
const config = { cwd: '/repo', model: 'original', effort: 'high', profile: 'approval' }
const request = { requestId: 'q', actionId: 'a', kind: 'file', subject: 'main.ts' }
const waiting = parse(conversation, {
  snapshot: {
    ...run,
    providerId: 'fake',
    accountId: 'account',
    threadId: 'thread',
    lastRun: null,
    phase: 'active',
    config,
    pending: [request],
    sequence: 2
  },
  history: [
    {
      commandId: 'first',
      prompt: 'Start',
      events: [
        { ...run, sequence: 1, kind: 'started', config },
        { ...run, sequence: 2, kind: 'requested', request }
      ]
    }
  ]
})
const catalog = {
  version: '1',
  models: [
    { id: 'original', efforts: ['high'], defaultEffort: 'high' },
    { id: 'small', efforts: ['low', 'medium'], defaultEffort: 'low' }
  ],
  profiles: ['approval', 'read-only'],
  features: { sandbox: 'confirmed', 'file-approval': 'confirmed', 'command-approval': 'confirmed' }
}

async function setup() {
  const start = vi.fn().mockResolvedValue({ reason: 'permission-required' })
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId: waiting.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: waiting }),
        capabilities: vi.fn().mockResolvedValue({ value: catalog }),
        start,
        answer: vi.fn().mockResolvedValue({ value: true })
      }
    }
  })
  await flushPromises()
  const update = (event: object) =>
    result.api.emitFor('native.updated', sessionId, parse(nativeEvent, { ...run, ...event }))
  return { ...result, start, update }
}

it('trennt Modellauswahl und offene Freigabe und erhält den Fokus im Kontext beim Abschluss', async () => {
  const { wrapper, update, start } = await setup()
  await wrapper.get('.selection').trigger('click')
  const [model, effort] = wrapper.findAll('select')
  await model!.setValue('small')
  expect(wrapper.get('dialog').text()).toContain('Anbieterstandard')
  await effort!.setValue('medium')
  await wrapper.get('dialog .close').trigger('click')
  expect(wrapper.get('.native-decision').text()).toContain('original · high')
  await wrapper.get('.access').trigger('click')
  expect(wrapper.get('dialog').text()).toContain('erst nach')
  expect(wrapper.get('input').attributes()).toHaveProperty('disabled')
  await wrapper.get('dialog .close').trigger('click')
  await wrapper.get('.context').trigger('click')
  const close = wrapper.get<HTMLButtonElement>('dialog .close')
  close.element.focus()
  expect(wrapper.get('dialog').text()).toContain('small · medium')
  expect(wrapper.get('dialog').text()).toContain('Laufender Auftrag')
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 3 })
  update({ kind: 'completed', sequence: 4 })
  await flushPromises()
  expect(wrapper.get('dialog').text()).toContain('Letzter Auftrag')
  expect(document.activeElement).toBe(close.element)
  await close.trigger('click')
  await wrapper.get('.access').trigger('click')
  await wrapper.findAll('input')[1]!.setValue(true)
  await wrapper.get('dialog .close').trigger('click')
  await wrapper.get('textarea').setValue('Nächster Auftrag')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({ options: { model: 'small', effort: 'medium', profile: 'approval' } })
  )
  expect(wrapper.text()).toContain('abgelehnt')
  wrapper.unmount()
})

it('bindet die Ablehnung an die Anfrage, fokussiert die Folgekarte und sperrt abgelaufene Entscheidungen', async () => {
  const { wrapper, update, api } = await setup()
  await wrapper.get('.native-decision button').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ decision: 'deny', requestId: 'q', subject: 'main.ts' })
  )
  update({ kind: 'requested', request: { ...request, requestId: 'new', deadline: 1 }, sequence: 3 })
  update({ kind: 'resolved', decision: 'deny', requestId: 'q', actionId: 'a', sequence: 4 })
  await flushPromises()
  expect(wrapper.get('.native-decision').text()).toContain('abgelaufen')
  expect(document.activeElement).toBe(wrapper.get('.native-decision').element)
  await wrapper.get('.native-decision button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  wrapper.unmount()
})
