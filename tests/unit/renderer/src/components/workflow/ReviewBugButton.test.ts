import { defineComponent } from 'vue'
import { afterEach, it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { ticket, openBoard } from './workflow-fixture'
import { useGuideStore } from '@src/renderer/src/stores/guide'
import { useReviewOverview } from '@src/renderer/src/composables/use-review-overview'
import ReviewBugButton from '@src/renderer/src/components/workflow/ReviewBugButton.vue'
import BugLinks from '@src/renderer/src/components/workflow/BugLinks.vue'
import { bugMarkdown } from '@src/shared/workflow/review-bug'

const source = ticket('01', { stage: 'verify', criteria: [{ label: 'Kontrast', checked: true }] })
let close: () => void
afterEach(() => close?.())
async function show() {
  const api = createFakeApi()
  api.answer(workflow.pointEvidence, () => ({ entries: [] }))
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.reportBug, () => ({ reason: 'changed' }))
  const host = defineComponent({
    components: { ReviewBugButton },
    setup() {
      const { guide } = useReviewOverview({ ticket: source }, () => false)
      return { guide, ticket: source }
    },
    template: '<ReviewBugButton v-if="guide.current" :guide="guide" :point="guide.current" :ticket="ticket"/>'
  })
  const { wrapper: w } = mountWithApp(host, { api, attach: true })
  close = () => w.unmount()
  openBoard({ tickets: [source] })
  await flushPromises()
  await w.get('.report-bug').trigger('click')
  await flushPromises()
  return { w, api, guide: w.vm.guide }
}
it('prüft beide Pflichtfelder, bewahrt den Entwurf und verhindert einen doppelten Auftrag', async () => {
  const { w, api } = await show()
  const form = w.get('dialog form')
  await w.get('.bug-title').setValue(' ')
  await w.get('.bug-actual').setValue('  ')
  await form.trigger('submit')
  expect(w.findAll('[aria-invalid=true]')).toHaveLength(2)
  expect(api.workflow.reportBug).not.toHaveBeenCalled()
  await w.get('.bug-title').setValue('Fehler')
  await w.get('.bug-actual').setValue('Beobachtung')
  await Promise.all([form.trigger('submit'), form.trigger('submit')])
  await flushPromises()
  expect(api.workflow.reportBug).toHaveBeenCalledTimes(1)
  expect(w.get<HTMLInputElement>('.bug-title').element.value).toBe('Fehler')
  expect(w.get('[role=alert]').text()).toContain('geändert')
  expect(api.workflow.changeReviewNotes).not.toHaveBeenCalled()
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
})
it('springt vom Bug zurück zum ursprünglichen Punkt', async () => {
  const origin = {
    requestId: crypto.randomUUID(),
    path: source.path,
    revision: 'abc',
    pointId: 'criterion:2',
    pointTitle: 'Kriterium 3',
    anchorKey: 'Farbe',
    assets: []
  }
  const bug = ticket('02', { type: 'bug', markdown: bugMarkdown('# Bug', origin) })
  const { wrapper: w } = mountWithApp(BugLinks, { props: { ticket: bug } })
  close = () => w.unmount()
  openBoard({ tickets: [source, bug] })
  await flushPromises()
  await w.get('.bug-origin').trigger('click')
  expect(useGuideStore().requested).toBe(source.path)
  expect(useGuideStore().of(source.path).pointId).toBe('criterion:2')
})

it('legt nach Teilfehler nicht doppelt an, beanstandet und bewahrt beim Zurücknehmen die Notiz', async () => {
  const { w, api, guide } = await show()
  api.answer(workflow.reportBug, () => ({ path: '.scratch/alpha/issues/02-fehler.md' }))
  let failed = true
  api.answer(workflow.changeReviewNotes, ({ change }) => {
    if (failed) return { reason: 'unavailable' }
    if (change.kind === 'create')
      return { notes: [{ ...change.note, id: crypto.randomUUID(), status: 'open', version: 1 }], journal: [] }
    return { notes: [], journal: [] }
  })
  await w.get('.bug-title').setValue('Fehler')
  await w.get('.bug-actual').setValue('Kontrast fehlt')
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('Bug angelegt')
  failed = false
  await w.get('dialog form').trigger('submit')
  await flushPromises()
  expect(api.workflow.reportBug).toHaveBeenCalledOnce()
  expect(guide.mark(guide.current!)).toBe('flag')
  await guide.withdraw()
  expect(api.workflow.changeReviewNotes).toHaveBeenLastCalledWith(
    expect.objectContaining({ change: expect.objectContaining({ kind: 'withdraw' }) })
  )
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.newSession.start).not.toHaveBeenCalled()
})

it('listet verknüpfte Bugs nach dem Neuladen und öffnet die Bugdetails', async () => {
  const origin = {
    requestId: crypto.randomUUID(),
    path: source.path,
    revision: 'abc',
    pointId: 'criterion:0',
    pointTitle: 'Kriterium 1',
    anchorKey: 'Farbe',
    assets: []
  }
  const bug = ticket('02', { type: 'bug', status: 'needs-triage', markdown: bugMarkdown('# Bug', origin) })
  const { wrapper: w } = mountWithApp(BugLinks)
  close = () => w.unmount()
  const state = openBoard({ tickets: [source, bug] })
  await flushPromises()
  expect(w.text()).toContain('Gemeldete Bugs')
  await w.get('.bug-row').trigger('click')
  expect(state.ticketPath).toBe(bug.path)
})
