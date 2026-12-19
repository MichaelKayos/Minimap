import { afterEach, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { feature } from '@tests/unit/builders'
import { seriesSelection } from '@src/shared/workflow/review-series'
import { useReviewSeriesStore } from '@src/renderer/src/stores/review-series'
import { useReviewActionsStore } from '@src/renderer/src/stores/review-actions'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useGuideStore } from '@src/renderer/src/stores/guide'
import { useViewStore } from '@src/renderer/src/stores/view'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import ReviewList from '@src/renderer/src/components/workflow/ReviewList.vue'
import { openBoard, ticket } from './workflow-fixture'
const a = ticket('02', { stage: 'verify' })
const b = ticket('03', { stage: 'verify', feature: 'beta' })
const c = ticket('04', { stage: 'verify' })
const features = [feature({ epic: 'one' }), feature({ id: 'beta', title: 'Beta', epic: 'two' })]
let close: () => void
afterEach(() => close?.())
function setup() {
  const { wrapper, api, pinia } = mountWithApp(ReviewList, { attach: true })
  close = () => wrapper.unmount()
  const board = openBoard({ tickets: [a, b, c], features })
  const series = useReviewSeriesStore()
  const actions = useReviewActionsStore()
  const view = useViewStore()
  return { board, series, actions, view, api, wrapper, pinia }
}
it('zählt Treffer, blockiert eine leere Auswahl und prüft erneut beim Wechsel des Filters', async () => {
  const { wrapper, series, api } = setup()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  await flushPromises()
  await wrapper.get('.series-entry button').trigger('click')
  const preview = () => document.querySelector('.series-preview')?.textContent
  const field = async (name: string, value: string) => {
    const input = document.querySelector<HTMLInputElement | HTMLSelectElement>('dialog [name="' + name + '"]')!
    input.value = value
    input.dispatchEvent(new Event(name === 'query' ? 'input' : 'change', { bubbles: true }))
    await flushPromises()
  }
  expect(preview()).toContain('3 Tickets')
  await field('query', 'unbekannt')
  expect(preview()).toContain('Keine passenden Tickets')
  expect(document.querySelector('dialog [type=submit]:disabled')).toBeTruthy()
  await field('query', '')
  await field('feature', 'beta')
  expect(preview()).toContain('1 Ticket')
  await field('scope', 'ready')
  expect(preview()).toContain('Keine passenden Tickets')
  await field('scope', 'attention')
  expect(preview()).toContain('1 Ticket')
  document.querySelector<HTMLButtonElement>('dialog [type=submit]')!.click()
  await flushPromises()
  expect(series.current?.path).toBe(b.path)
})
it('verlinkt einzelne Entscheidungen und macht auch die letzte Schnellabnahme aus der Bilanz rückgängig', async () => {
  const { wrapper, api, pinia, series, actions } = setup()
  wrapper.unmount()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  api.answer(workflow.quickAccept, () => ({
    ticket: { ...a, status: 'resolved' },
    token: crypto.randomUUID(),
    expiresAt: Date.now() + 15000
  }))
  api.answer(workflow.undoQuick, () => ({ ticket: a }))
  const page = mountWithApp(ReviewPage, { api, pinia, attach: true }).wrapper
  close = () => page.unmount()
  series.start([a])
  await flushPromises()
  expect(page.get('.series-position').text()).toContain('1 von 1')
  await actions.quick({ path: a.path, hash: a.hash, worktree: '/wt', head: 'b'.repeat(40), runs: ['ok'] }, '')
  await flushPromises()
  expect(page.get('.series-outcome').text()).toContain('Abgenommen')
  await page.get('.undo-quick').trigger('click')
  await flushPromises()
  expect(page.get('.series-position').text()).toContain('1 von 1')
  expect(series.outcomes).toEqual([])
})
it('schneidet die Filter miteinander und bewahrt die Reihenfolge', () => {
  const facts = new Map([
    [b.path, { ready: true, again: false }],
    [a.path, { ready: false, again: true }]
  ])
  const select = (scope: 'all' | 'again' | 'attention' | 'ready', epic = '', feature = '', query = '') =>
    seriesSelection([b, c, a], features, facts, { scope, epic, feature, query })
  expect(select('ready')).toEqual([b])
  expect(select('attention')).toEqual([a])
  expect(select('again', 'one', 'alpha', '#02')).toEqual([a])
  expect(select('all', 'two', 'alpha')).toEqual([])
  expect(select('all', 'one')).toEqual([c, a])
  expect(select('all', '', '', ' BETA ')).toEqual([b])
})
it('behält den aktuellen Punkt, stellt nur ein Ticket zurück und überspringt fremde Abschlüsse', async () => {
  const { board, series, view } = setup()
  const guide = useGuideStore()
  series.start([a, b, c])
  guide.of(a.path).pointId = 'x'
  guide.of(a.path).paused = true
  useWorkflowNavigationStore().showFeatures()
  series.resume()
  expect(guide.of(a.path)).toMatchObject({ pointId: 'x', paused: false })
  series.defer()
  expect(view.view).toEqual({ kind: 'review', path: b.path })
  board.snapshot = { ...board.snapshot!, tickets: [a, c] }
  await flushPromises()
  expect(series.current?.path).toBe(c.path)
  series.defer()
  expect(series.current?.path).toBe(a.path)
  expect(series.outcomes).toEqual([])
})
it('wartet auf die einzelne Entscheidung und kehrt nach Schnellrücknahme zurück', async () => {
  const { series, actions, api, view } = setup()
  series.start([a, b])
  api.answer(workflow.decide, () => ({ write: { kind: 'refused', reason: 'gone' }, handedOff: false }))
  await actions.submit({ ticket: a, action: { kind: 'accept' }, start: false, notes: [], stand: '', warnings: [] })
  await flushPromises()
  expect(series.current?.path).toBe(a.path)
  const accepted = {
    kind: 'accept',
    stand: '',
    warnings: [],
    time: 1,
    session: 'none',
    handedOff: false,
    quick: true
  } as const
  actions.receipts.set(a.path, { ...accepted, warnings: [] })
  await flushPromises()
  expect(series.current?.path).toBe(b.path)
  actions.receipts.delete(a.path)
  await flushPromises()
  expect(view.view).toEqual({ kind: 'review', path: a.path })
  actions.receipts.set(a.path, { ...accepted, warnings: [] })
  await flushPromises()
  actions.receipts.set(b.path, { ...accepted, quick: false, kind: 'return', session: 'pending', warnings: [] })
  await flushPromises()
  expect(series.current?.path).toBe(b.path)
  actions.receipts.set(b.path, { ...accepted, quick: false, kind: 'return', session: 'started', warnings: [] })
  await flushPromises()
  expect(series.current).toBeUndefined()
  expect(series.outcomes.map((row) => row.kind)).toEqual(['accept', 'return'])
})
it('zeigt beim Einzelaufruf des pausierten Serientickets „Prüfung fortsetzen“ statt der Position (D52)', async () => {
  const { wrapper, api, pinia, series, view } = setup()
  wrapper.unmount()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  const page = mountWithApp(ReviewPage, { api, pinia, attach: true }).wrapper
  close = () => page.unmount()
  series.start([a, b])
  await flushPromises()
  expect(page.find('.series-position').exists()).toBe(true)
  useWorkflowNavigationStore().showFeatures()
  await flushPromises()
  useWorkflowNavigationStore().openReview(a.path)
  await flushPromises()
  expect(view.view).toEqual({ kind: 'review', path: a.path })
  expect(page.find('.series-position').exists()).toBe(false)
  await page.get('.series-resume').trigger('click')
  await flushPromises()
  expect(series.running).toBe(true)
  expect(page.get('.series-position').text()).toContain('1 von 2')
})
