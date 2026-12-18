import { afterEach, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { feature } from '@tests/unit/builders'
import { useReviewSeriesStore } from '@src/renderer/src/stores/review-series'
import { useReviewActionsStore, type Receipt } from '@src/renderer/src/stores/review-actions'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useViewStore } from '@src/renderer/src/stores/view'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import ReviewList from '@src/renderer/src/components/workflow/ReviewList.vue'
import { openBoard, ticket } from './workflow-fixture'

const a = ticket('02', { stage: 'verify' })
const b = ticket('03', { stage: 'verify', feature: 'beta' })
const features = [feature({ epic: 'one' }), feature({ id: 'beta', title: 'Beta', epic: 'two' })]
const receipt = (kind: Receipt['kind']): Receipt => ({
  kind,
  stand: '',
  warnings: [],
  time: 1,
  session: 'none',
  handedOff: false
})
let close: () => void
afterEach(() => close?.())

function mountPage() {
  const { wrapper, api } = mountWithApp(ReviewPage, { attach: true })
  close = () => wrapper.unmount()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  const board = openBoard({ tickets: [a, b], features })
  return { wrapper, board, series: useReviewSeriesStore(), actions: useReviewActionsStore(), view: useViewStore() }
}

it('trennt Abgenommene und Zurückgegebene und bleibt nach dem Öffnen eines Tickets bis zum Schließen erreichbar', async () => {
  const { wrapper, series, actions, view } = mountPage()
  series.start([a, b])
  await flushPromises()
  actions.receipts.set(a.path, receipt('accept'))
  await flushPromises()
  actions.receipts.set(b.path, receipt('return'))
  await flushPromises()
  expect(series.finished).toBe(true)
  expect(wrapper.findAll('.series-group.accept .series-outcome').map((row) => row.text())).toEqual([
    expect.stringContaining('#02')
  ])
  expect(wrapper.findAll('.series-group.return .series-outcome').map((row) => row.text())).toEqual([
    expect.stringContaining('#03')
  ])
  await wrapper.get('.series-group.return .series-outcome').trigger('click')
  await flushPromises()
  expect(view.view).toEqual({ kind: 'review', path: b.path })
  expect(series.finished).toBe(false)
  expect(series.done).toBe(true)
  series.showResult()
  await flushPromises()
  expect(series.finished).toBe(true)
  await wrapper.get('.series-close').trigger('click')
  await flushPromises()
  expect(series.done).toBe(false)
  expect(series.outcomes).toEqual([])
})

it('hält die Ergebnisse bereit, wenn jemand anderes das letzte Ticket außerhalb der Prüfseite verschiebt', async () => {
  const { wrapper, api } = mountWithApp(ReviewList, { attach: true })
  close = () => wrapper.unmount()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  const board = openBoard({ tickets: [a, b], features })
  const series = useReviewSeriesStore()
  const actions = useReviewActionsStore()
  series.start([a, b])
  actions.receipts.set(a.path, receipt('accept'))
  await flushPromises()
  expect(series.current?.path).toBe(b.path)
  useWorkflowNavigationStore().showFeatures()
  board.snapshot = {
    ...board.snapshot!,
    tickets: [
      { ...a, stage: 'closed' },
      { ...b, stage: 'closed' }
    ]
  }
  await flushPromises()
  expect(series.done).toBe(true)
  const results = wrapper.findAll('.series-entry button').find((button) => button.text() === 'Ergebnisse ansehen')
  expect(results).toBeTruthy()
  await results!.trigger('click')
  await flushPromises()
  expect(useViewStore().view).toEqual({ kind: 'review', path: b.path })
  expect(series.finished).toBe(true)
  expect(series.outcomes.map((row) => row.ticket.path)).toEqual([a.path])
})
