import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { workflow } from '@src/shared/contract/workflow'
import { clipboard } from '@src/shared/contract/clipboard'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { useRunbook } from '@src/renderer/src/composables/use-runbook'
import RunbookPanel from '@src/renderer/src/components/workflow/RunbookPanel.vue'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import TicketDetails from '@src/renderer/src/components/workflow/TicketDetails.vue'
import { openBoard, ticket } from './workflow-fixture'
let close: () => void
afterEach(() => close?.())
const steps = ['Start', 'Ende'].map((name) => ({
  id: crypto.randomUUID(),
  type: 'command' as const,
  name,
  reference: 'CI',
  environment: 'Test',
  command: 'echo ' + name,
  details: 'Ausgabe prüfen',
  status: 'open' as const
}))
function setup() {
  const api = createFakeApi()
  api.answer(workflow.runbook, (path) => ({ steps: path.includes('/01-') ? steps : [], version: '1' }))
  api.answer(workflow.saveRunbook, (change) => ({ steps: change.steps, version: '2' }))
  api.answer(clipboard.writeText, () => ({ ok: true }))
  return api
}
async function show() {
  const api = setup()
  const host = defineComponent({
    components: { RunbookPanel },
    setup() {
      const item = ref(ticket('01'))
      return { model: useRunbook(() => item.value), visible: ref(true), item }
    },
    template: '<RunbookPanel v-if="visible" :model="model"/>'
  })
  const { wrapper: w } = mountWithApp(host, { api, attach: true })
  close = () => w.unmount()
  await flushPromises()
  return { w, api }
}
it('behält die Tastaturauswahl nach einem Reiterwechsel, kopiert und zählt nur manuell', async () => {
  const { w, api } = await show()
  expect(w.get('.run-progress').text()).toContain('0 von 2')
  expect(w.get('.run-step').attributes('aria-label')).toContain('Schritt 1')
  // Die Art bleibt auch mit Referenz sichtbar, nicht nur im zugänglichen Namen.
  expect(w.get('.run-step small').text()).toBe('Befehl · CI')
  await w.get('.run-step').trigger('keydown', { key: 'ArrowDown' })
  await flushPromises()
  expect(document.activeElement).toBe(w.findAll('.run-step')[1]!.element)
  expect(w.get('li:nth-child(2) .step-details').text()).toContain('echo Ende')
  w.vm.visible = false
  await flushPromises()
  w.vm.visible = true
  await flushPromises()
  await w.get('.copy-command').trigger('click')
  expect(api.clipboard.writeText).toHaveBeenCalledWith('echo Ende')
  await w.get('.step-status').setValue('done')
  await flushPromises()
  expect(w.get('.run-progress').text()).toContain('1 von 2')
  expect(api.workflow.update).not.toHaveBeenCalled()
  await w.get('.pending').trigger('click')
  expect(w.findAll('.run-step')).toHaveLength(1)
})
it('unterscheidet leere Suche und leeres Ticket und kann Schritte hinzufügen und bearbeiten', async () => {
  const { w } = await show()
  await w.get('input[type=search]').setValue('nichts')
  expect(w.text()).toContain('Keine passenden Schritte')
  w.vm.item = ticket('02')
  await flushPromises()
  expect(w.text()).toContain('Noch keine Schritte')
  await w.get('.add-step').trigger('click')
  await w.get('.step-name').setValue('Sichten')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('.run-step').text()).toContain('Sichten')
  await w.get('.edit-step').trigger('click')
  await w.get('.step-name').setValue('Prüfen')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('.run-step').text()).toContain('Prüfen')
})
it('erreicht den manuellen Status über die geschlossenen Ticketdetails', async () => {
  const api = setup()
  const { wrapper: w } = mountWithApp(TicketDetails, { api, stubs: { FileSearch: true, TemplateSplitButton: true } })
  close = () => w.unmount()
  const item = ticket('01', { status: 'resolved' })
  openBoard({ ticketPath: item.path, tickets: [item] })
  await flushPromises()
  await w.get('.runbook-link').trigger('click')
  await flushPromises()
  await w.get('.step-status').setValue('done')
  await flushPromises()
  expect(api.workflow.saveRunbook).toHaveBeenCalled()
  expect(api.workflow.update).not.toHaveBeenCalled()
})

it('zeigt den gemeinsamen Kopf der Reiter und bewahrt die Auswahl und Eingaben im Runbook', async () => {
  const api = setup()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  const { wrapper: w } = mountWithApp(ReviewPage, { api })
  close = () => w.unmount()
  openBoard({ tickets: [ticket('01', { stage: 'verify' })] })
  useWorkflowNavigationStore().openReview('alpha/01')
  await flushPromises()
  const tab = async (label: string) => {
    await w
      .findAll('.review-tabs button')
      .find((button) => button.text() === label)!
      .trigger('click')
    await flushPromises()
  }
  await tab('Runbook')
  await w.findAll('.run-step')[1]!.trigger('click')
  await w.get('.edit-step').trigger('click')
  await w.get('.step-name').setValue('Entwurf')
  await tab('Prüfnotizen')
  expect(w.find('.tab-heading .add-note').exists()).toBe(true)
  await tab('Runbook')
  expect(w.find('.tab-heading .add-step').exists()).toBe(true)
  expect(w.get<HTMLInputElement>('.step-name').element.value).toBe('Entwurf')
  expect(w.get('.step-details').text()).toContain('Ende')
  expect(w.find('header button').exists()).toBe(false)
})
it('behält bei einem Schreibkonflikt den Entwurf und die bisherige Anzeige', async () => {
  const { w, api } = await show()
  api.answer(workflow.saveRunbook, () => ({ reason: 'changed' }))
  await w.get('.edit-step').trigger('click')
  await w.get('.step-name').setValue('Neue Fassung')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('geändert')
  expect(w.get<HTMLInputElement>('.step-name').element.value).toBe('Neue Fassung')
  expect(w.get('.run-step').text()).toContain('Start')
})
