import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { open, text } from './file-preview.testutil'
import { worker } from './file-preview-worker.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

it('bewahrt Bearbeitungen und Ergänzung bei neuem Text, warnt und startet nichts', async () => {
  const path = 'Plan.md'
  const note = {
    id: '91dcaaad-82ac-45e8-b56b-f049aa624aa4',
    path,
    body: 'Warum?',
    status: 'open' as const,
    kind: 'question' as const
  }
  worker.html = () => '<p>Plan</p>'
  const { wrapper, api, send } = await open(text('Plan'), {
    path,
    api: { preview: { reviewNotes: async () => ({ notes: [{ note, version: 'v1' }], invalid: 0 }) } }
  })
  await wrapper.get('.review-toggle').trigger('click')
  expect(wrapper.get('.prepare-review').attributes('disabled')).toBeDefined()
  await wrapper.get('.pick-note').setValue(true)
  await wrapper.get('.prepare-review').trigger('click')
  await vi.dynamicImportSettled()
  await vi.waitFor(() => expect(wrapper.find('.prompt-request').exists()).toBe(true), { timeout: 10000 })
  const request = wrapper.get<HTMLTextAreaElement>('.prompt-request')
  expect(request.element.value).toContain('Warum?')
  await request.setValue('Erkläre die Entscheidung.')
  await wrapper.get('.prompt-extra').setValue('Berücksichtige die Skizze.')
  expect(wrapper.get('.prompt-preview').text()).toContain('Erkläre die Entscheidung.')
  expect(wrapper.get('.prompt-preview').text()).toContain('Berücksichtige die Skizze.')
  await send(text('Neue Fassung', 'h2'))
  await flushPromises()
  expect(wrapper.find('.prompt-stale').exists()).toBe(true)
  expect(wrapper.get('.prompt-preview').text()).toContain('Berücksichtige die Skizze.')
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(api.sessions.resume).not.toHaveBeenCalled()
  expect(api.clipboard.writeText).not.toHaveBeenCalled()
  expect(api.preview.markdownHistory).not.toHaveBeenCalled()
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
})

it('erhält eine eingegebene Absatzfrage bei einer neuen Dateifassung und sperrt die Übergabe', async () => {
  worker.html = () => '<p>Plan</p>'
  const { wrapper, send } = await open(text('Plan'), { path: 'Plan.md' })
  wrapper
    .getComponent({ name: 'ReviewActions' })
    .vm.$emit('ask', { quote: 'Plan', markdown: 'Plan', start: 0, end: 4, startLine: 1, endLine: 1 })
  await flushPromises()
  await vi.dynamicImportSettled()
  await vi.waitFor(() => expect(wrapper.find('.review-question textarea').exists()).toBe(true), { timeout: 10000 })
  const selector = '.review-question textarea'
  await wrapper.get(selector).setValue('Meine Frage')
  // Die Übergabe erscheint mit der Prüfsumme des Dokuments; `flushPromises` wartet darauf nicht (testarchitektur/97).
  await vi.waitFor(() => expect(wrapper.find('.handoff-copy').exists()).toBe(true))
  await send(text('Neue Fassung', 'h2'))
  await flushPromises()
  expect(wrapper.get<HTMLTextAreaElement>(selector).element.value).toBe('Meine Frage')
  expect(wrapper.get('.review-question [role=alert]').text()).toContain('geändert')
  expect(wrapper.get('.handoff-copy').attributes('disabled')).toBeDefined()
})
