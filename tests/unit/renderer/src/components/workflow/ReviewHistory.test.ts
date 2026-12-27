import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import ReviewHistory from '@src/renderer/src/components/workflow/ReviewHistory.vue'
it('zeigt den optionalen Rückblick erst nach Einschalten und entfernt ihn beim Ausschalten', async () => {
  const api = createFakeApi()
  api.answer(workflow.reviewHistory, () => ({ enabled: false, events: [] }))
  api.answer(workflow.setReviewHistory, (enabled) => ({
    enabled,
    events: enabled ? [{ ticket: 'a'.repeat(64), at: 100, kind: 'reopened' }] : []
  }))
  const { wrapper } = mountWithApp(ReviewHistory, { api })
  await flushPromises()
  expect(wrapper.find('ol').exists()).toBe(false)
  expect(wrapper.get('#' + wrapper.get('input').attributes('aria-describedby')).text()).toContain(
    'Nur Ereignisart, Zeitpunkt und Ticket-Pseudonym'
  )
  await wrapper.get('input').setValue(true)
  await flushPromises()
  expect(wrapper.text()).toContain('Wieder geöffnet')
  expect(wrapper.get('time').attributes('title')).toBeTruthy()
  await wrapper.get('input').setValue(false)
  await flushPromises()
  expect(wrapper.find('ol').exists()).toBe(false)
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.workflowRuns.repeat).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('nennt ein gescheitertes Löschen anders als einen nicht lesbaren Rückblick', async () => {
  const api = createFakeApi()
  api.answer(workflow.reviewHistory, () => ({ reason: 'unavailable' as const }))
  api.answer(workflow.setReviewHistory, () => ({ reason: 'not-deleted' as const }))
  const { wrapper } = mountWithApp(ReviewHistory, { api })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Rückblick nicht verfügbar')
  await wrapper.findAll('[role=alert] button')[1]!.trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Rückblick noch nicht gelöscht')
  wrapper.unmount()
})
