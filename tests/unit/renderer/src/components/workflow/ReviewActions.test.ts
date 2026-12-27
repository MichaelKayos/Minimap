import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflow } from '@src/shared/contract/workflow'
import { openBoard, ticket } from './workflow-fixture'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import { useIndependentReviewStore } from '@src/renderer/src/stores/independent-review'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { sid } from '@tests/fakes/session-id'
let close: () => void
afterEach(() => close?.())
const current = ticket('02', { stage: 'verify' })
async function show() {
  const api = createFakeApi()
  const note = {
    id: 'd48a463a-f8f9-4539-b586-b9d8960604ef',
    kind: 'draft',
    text: 'Korrigieren',
    revision: 'abc',
    status: 'open',
    version: 1,
    anchor: { kind: 'ticket' }
  } as const
  api.answer(workflow.reviewNotes, () => ({ notes: [note], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  close = () => wrapper.unmount()
  openBoard({ tickets: [current] })
  useWorkflowNavigationStore().openReview(current.path)
  await flushPromises()
  return { api, wrapper, note }
}
it('hält die Entscheidung in allen vier Reitern unter dem Inhalt und sperrt die Abnahme während einer Prüfung', async () => {
  const { wrapper, api } = await show()
  for (const tab of wrapper.findAll('.review-tabs button')) {
    await tab.trigger('click')
    await flushPromises()
    expect(wrapper.find('.review-page>header .ticket-decisions').exists()).toBe(false)
    expect(wrapper.find('.ticket-decisions').exists()).toBe(true)
    if (tab.classes().includes('changes-tab')) expect(wrapper.get('.accept-ticket').text()).toBe('Ticket abnehmen')
  }
  expect(wrapper.findAll('.review-tabs button')).toHaveLength(4)
  useIndependentReviewStore().state = { state: 'running', enabled: true, head: null, report: null }
  await flushPromises()
  expect(wrapper.get('.accept-ticket').attributes('disabled')).toBeDefined()
  expect(api.workflow.decide).not.toHaveBeenCalled()
})
it('sperrt die Abnahme während der Vormerkung nur am betroffenen Ticket', async () => {
  const { wrapper, api } = await show()
  const runs = useWorkflowRunsStore()
  const entry = { path: current.path, hash: current.hash, index: 0, state: 'pending' as const }
  runs.background = [{ ...entry, path: 'anderes Ticket' }]
  await flushPromises()
  expect(wrapper.get('.accept-ticket').attributes('disabled')).toBeUndefined()
  runs.background = [entry]
  await flushPromises()
  expect(wrapper.get('.accept-ticket').attributes('disabled')).toBeDefined()
  expect(api.workflow.decide).not.toHaveBeenCalled()
})
it('nennt nach der Abnahme die offenen Punkte und entfernt das Ticket aus der Prüfliste', async () => {
  const { wrapper, api } = await show()
  api.workflow.decide.mockResolvedValue({
    write: { kind: 'saved', ticket: { ...current, status: 'resolved' } },
    handedOff: true
  })
  await wrapper.get('.accept-ticket').trigger('click')
  await flushPromises()
  await wrapper.get('dialog form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('.decision-result').text()).toContain('Abgenommen · geschlossen')
  expect(wrapper.get('.decision-result details').text()).toContain('Keine Abnahmekriterien')
  expect(wrapper.find('.ticket-decisions').exists()).toBe(false)
  expect(useWorkflowStateStore().reviewTickets).toHaveLength(0)
  expect(api.newSession.start).not.toHaveBeenCalled()
})
it.each([true, false])(
  'behält eine erfolgreiche Rückgabe bei und meldet das Ergebnis des Starts (%s)',
  async (start) => {
    const { wrapper, api } = await show()
    api.workflow.decide.mockResolvedValue({
      write: { kind: 'saved', ticket: { ...current, stage: 'build' } },
      handedOff: true
    })
    api.newSession.choices.mockResolvedValue({ model: 'opus' } as never)
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'Fehler' } })
    await wrapper.get('.return-ticket').trigger('click')
    await flushPromises()
    await wrapper.get('textarea').setValue('Suche korrigieren')
    await wrapper.get('.start-rework').setValue(start)
    await wrapper.get('dialog form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.decision-result').text()).toContain('Zurückgegeben')
    expect(wrapper.get('.rework-state').text()).toContain(start ? 'nicht gestartet' : 'Keine Session')
    expect(api.newSession.start).toHaveBeenCalledTimes(start ? 1 : 0)
    expect(api.workflow.decide).toHaveBeenCalledOnce()
  }
)
it('bestätigt fehlende Kriterien einmal und fokussiert bei Warnungen Abbrechen', async () => {
  const { wrapper, api } = await show()
  await wrapper.get('.accept-ticket').trigger('click')
  await flushPromises()
  expect(wrapper.get('dialog').text()).toContain('Keine Abnahmekriterien')
  expect(wrapper.get('dialog').text()).toContain('1 Entwurf')
  expect(document.activeElement).toBe(wrapper.get('.cancel-decision').element)
  await wrapper.get('.cancel-decision').trigger('click')
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
})
it('behält den Auftrag nach einem Konflikt, startet nach erfolgreicher Wiederholung nur einmal', async () => {
  const { wrapper, api, note } = await show()
  api.answer(workflow.changeReviewNotes, () => ({
    notes: [{ ...note, kind: 'note', status: 'inProgress', version: 3 }],
    journal: []
  }))
  const returned = { ...current, stage: 'build', hash: 'saved' }
  api.workflow.decide
    .mockResolvedValueOnce({ write: { kind: 'changed', ticket: { ...current, hash: 'changed' } }, handedOff: false })
    .mockResolvedValue({ write: { kind: 'saved', ticket: returned }, handedOff: true })
  api.newSession.choices.mockResolvedValue({ model: 'opus' } as never)
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
  api.workflow.update.mockResolvedValue({ kind: 'saved', ticket: returned })
  await wrapper.get('.return-ticket').trigger('click')
  await flushPromises()
  expect(wrapper.get('dialog').text()).toContain('Entwurf')
  const task = wrapper.get('textarea')
  await task.setValue('Abstände')
  await wrapper.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect((task.element as HTMLTextAreaElement).value).toBe('Abstände')
  const form = wrapper.get('dialog form')
  await Promise.all([form.trigger('submit'), form.trigger('submit')])
  await flushPromises()
  expect(api.workflow.decide).toHaveBeenLastCalledWith(
    expect.objectContaining({ hash: 'changed', action: { kind: 'return', task: 'Abstände', selected: [note.id] } })
  )
  expect(api.newSession.start).toHaveBeenCalledOnce()
  expect(api.workflow.changeReviewNotes).toHaveBeenCalledWith({
    path: current.path,
    change: { kind: 'begin', targets: [{ id: note.id, version: note.version + 1 }] }
  })
  expect(wrapper.text()).toContain('Nacharbeit gestartet')
})

it('nennt die unabhängige Rückgabe auch im Abnahmedialog', async () => {
  const { wrapper } = await show()
  useIndependentReviewStore().state = {
    enabled: true,
    head: 'a'.repeat(40),
    state: 'complete',
    report: {
      sessionId: sid('00000000-0000-4000-8000-000000000001'),
      revision: 'd'.repeat(64),
      observations: ['Eingabe'],
      unchecked: [],
      verdict: { date: '2026-12-15', verdict: 'return', reason: 'Fokus fehlt' }
    }
  }
  await flushPromises()
  expect(wrapper.get('.return-ticket').classes()).toContain('primary')
  await wrapper.get('.accept-ticket').trigger('click')
  await flushPromises()
  expect(wrapper.get('dialog').text()).toContain('Unabhängige Review empfiehlt Rückgabe')
})
