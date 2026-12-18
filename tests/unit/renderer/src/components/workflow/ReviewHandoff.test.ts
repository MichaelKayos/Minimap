import { afterEach, it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { sid } from '@tests/fakes/session-id'
import { uid } from '@tests/fakes/inbox-snapshot'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import { ticket, openBoard } from './workflow-fixture'
let close: () => void
afterEach(() => close?.())
const first = {
  kind: 'objection',
  id: uid(1),
  revision: 'head',
  anchor: { kind: 'criterion', key: '#1' },
  status: 'open',
  version: 1,
  text: 'Korrigieren'
} as const
const extra = { ...first, anchor: { kind: 'ticket' as const }, id: uid(2), text: 'Optional', kind: 'note' as const }
const item = ticket('02', { stage: 'verify' })
async function show() {
  const api = createFakeApi()
  const journal = [
    { at: 1, key: first.id + ':1', note: first },
    { at: 2, key: extra.id + ':1', note: extra }
  ]
  api.answer(workflow.reviewNotes, () => ({ notes: [first, extra], journal }))
  api.inbox.reviewThread.mockResolvedValue({
    thread: {
      reference: { environment: uid(3), threadId: first.id, ticket: item.path },
      events: journal.map((entry) => ({ ...entry, kind: 'review' as const }))
    }
  })
  api.answer(workflow.pointEvidence, () => ({
    entries: [
      { anchorKey: '#1', revision: 'head', pointId: 'criterion:0', target: 'point', text: 'Bildvergleich', files: [] }
    ]
  }))
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  await wrapper.get('.return-ticket').trigger('click')
  await flushPromises()
  return { wrapper, api, journal }
}
it('liefert der Nacharbeit nur den bestätigten historischen Chat und zeigt ihn auch im Ergebnis', async () => {
  const { wrapper, api, journal } = await show()
  const snapshot = uid(7)
  const returned = {
    ...item,
    hash: 'saved',
    stage: 'build',
    comments: '- Rückgabe · [Inbox-Chat](minimap-review:' + snapshot + ')'
  }
  api.workflow.decide.mockResolvedValue({ write: { kind: 'saved', ticket: returned }, handedOff: true })
  api.workflow.update.mockResolvedValue({ kind: 'saved', ticket: returned })
  const reference = { environment: uid(3), ticket: item.path, threadId: first.id }
  api.workflow.returnHistory.mockResolvedValue({
    entries: [
      {
        id: snapshot,
        at: 1,
        returnedHash: 'saved',
        ticket: item,
        original: null,
        code: null,
        notes: [first, extra],
        journal,
        checks: [],
        independent: null,
        missing: [],
        action: {
          kind: 'return',
          task: 'Ziel',
          selected: [first.id],
          handoff: {
            bugs: [],
            assets: [],
            proofs: [],
            chat: { ...reference, eventKeys: journal.map((entry) => entry.key), messageIds: [] }
          }
        },
        chat: { reference, events: journal.map((event) => ({ ...event, kind: 'review' as const })), messages: [] }
      }
    ]
  })
  api.newSession.choices.mockResolvedValue({ model: 'opus' } as never)
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
  await wrapper.get('.link-chat').setValue(true)
  await wrapper.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.newSession.start.mock.calls[0]?.[0].request?.prompt).toContain('Optional')
  await wrapper.get('.return-chat').trigger('click')
  await flushPromises()
  expect(wrapper.get('.decision-result ol').text()).toContain('Korrigieren')
})
it('bewahrt den eigenen Auftrag, entfernt abgewählte Belege und verlangt die erneute Wahl des ganzen Chats', async () => {
  const { wrapper, api } = await show()
  const preview = () => wrapper.get('.handoff-preview').text()
  expect(preview()).toContain('Bildvergleich')
  expect(preview()).not.toContain('Optional')
  await wrapper.get('.rework-task').setValue('Eigenes Ziel')
  const chat = wrapper.get<HTMLInputElement>('.link-chat')
  expect(chat.element.checked).toBe(false)
  await chat.setValue(true)
  const notes = wrapper.findAll('input[name=note]')
  await notes[0]!.setValue(false)
  expect(chat.element.checked).toBe(false)
  expect(preview()).not.toContain('Bildvergleich')
  await notes[1]!.setValue(true)
  expect(preview()).toContain('Optional')
  expect(wrapper.get<HTMLTextAreaElement>('.rework-task').element.value).toBe('Eigenes Ziel')
  await wrapper.get('.start-rework').setValue(false)
  await wrapper.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.workflow.decide).toHaveBeenCalledWith(
    expect.objectContaining({ action: { kind: 'return', task: 'Eigenes Ziel', selected: [extra.id] } })
  )
  expect(api.newSession.start).not.toHaveBeenCalled()
})
it('behält einen Anhang, wenn die Rückgabe abgebrochen wird', async () => {
  const api = createFakeApi()
  api.answer(workflow.reviewNotes, () => ({ notes: [first], journal: [] }))
  const asset = {
    id: crypto.randomUUID(),
    src: 'assets/02-proof-' + crypto.randomUUID() + '-1.bin',
    name: 'protokoll.log',
    mime: null,
    size: 6,
    hash: 'a'.repeat(64)
  }
  api.answer(workflow.pointEvidence, () => ({
    entries: [{ anchorKey: '#1', revision: 'head', pointId: 'criterion:0', target: 'point', text: '', files: [asset] }]
  }))
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  const giveBack = async () => {
    await wrapper.get('.return-ticket').trigger('click')
    await flushPromises()
    return wrapper.get('dialog').text()
  }
  expect(await giveBack()).toContain('protokoll.log')
  await wrapper.get('.cancel-decision').trigger('click')
  await flushPromises()
  expect(wrapper.find('dialog').exists()).toBe(false)
  expect(api.workflow.changePointEvidence).not.toHaveBeenCalled()
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(await giveBack()).toContain('protokoll.log')
})
