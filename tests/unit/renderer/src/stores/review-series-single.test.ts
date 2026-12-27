import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { workflow } from '@src/shared/contract/workflow'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Receipt } from '@src/renderer/src/stores/review-actions'
import { useReviewActionsStore } from '@src/renderer/src/stores/review-actions'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGuideStore } from '@src/renderer/src/stores/guide'
import { useReviewSeriesStore } from '@src/renderer/src/stores/review-series'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useReviewReturnStore } from '@src/renderer/src/stores/work-context-review-return'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, snapshot, ticket } from '../../../builders'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

// Prüfserie, Pause und Einzelentscheidung aus dem Reiter „Reviews“ (M15, Ticket 77; D52).

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const first = ticket({ path: '.scratch/git/issues/84-leiste.md', feature: 'git', number: '84', stage: 'verify' })
const second = ticket({ path: '.scratch/rahmen/issues/84-fokus.md', feature: 'rahmen', number: '84', stage: 'verify' })
const titles = { inbox: '', clarify: '', ready: '', build: '', verify: '', closed: '' }
const decided = (session: Receipt['session'] = 'none'): Receipt => ({
  kind: 'accept',
  time: 1,
  stand: '',
  warnings: [],
  handedOff: true,
  session
})

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const board = useWorkflowStateStore()
  board.config = defaultConfig(titles, '', '', '')
  board.snapshot = snapshot({
    features: [feature({ id: 'git', path: '.scratch/git' }), feature({ id: 'rahmen', path: '.scratch/rahmen' })],
    tickets: [first, second]
  })
  const contexts = useWorkContextsStore()
  contexts.loaded = true
  contexts.contexts = [{ id, title: 'Git-Leiste' } as never]
})

/** Wie der Reiter: Rückweg merken, dann die Serie mit der ausdrücklichen Auswahl starten. */
async function startFromTab() {
  const view = useViewStore()
  await view.navigate({ type: 'workContext', id })
  const returning = useReviewReturnStore()
  const series = useReviewSeriesStore()
  returning.arm(id, first.path, 60)
  series.start([first, second])
  await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
  return { view, returning, series }
}

/** Prüfpunkt, Leseposition und Notizentwurf am ersten Ticket, dann „Pausieren“. */
function pauseAtSecondPoint() {
  const record = useGuideStore().of(first.path)
  record.pointId = 'punkt-2'
  record.scroll = 320
  record.diff = true
  record.objections.set('punkt-2', 'Entwurf der Notiz')
  record.paused = true
  return record
}

describe('Prüfserie aus dem Arbeitsstand', () => {
  it('nimmt B nach Einzelentscheidung aus der pausierten Serie, kehrt zum Aufrufer zurück und hält A', async () => {
    const { view, returning, series } = await startFromTab()
    expect(series.running).toBe(true)
    pauseAtSecondPoint()
    await flushPromises()
    expect(series.running).toBe(false)
    useWorkflowNavigationStore().openReview(second.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    useReviewActionsStore().receipts.set(second.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'workContext', id }))
    expect(series.current?.path).toBe(first.path)
    expect(series.count).toBe(1)
    expect(series.outcomes).toEqual([])
    expect(useGuideStore().of(first.path)).toMatchObject({ pointId: 'punkt-2', paused: true, scroll: 320, diff: true })
    expect(returning.restore).toMatchObject({ contextId: id })

    // Erst das ausdrückliche Fortsetzen führt zurück zu A, mit Punkt, Diff, Leseposition und Entwurf.
    returning.arm(id, first.path, 0)
    series.resume()
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    expect(series.running).toBe(true)
    const record = useGuideStore().of(first.path)
    expect(record).toMatchObject({ pointId: 'punkt-2', paused: false, scroll: 320, diff: true })
    expect(record.objections.get('punkt-2')).toBe('Entwurf der Notiz')
  })

  it('springt nur im laufenden Serienablauf zum nächsten Ticket und behält den Rückweg', async () => {
    const { view, returning, series } = await startFromTab()
    useReviewActionsStore().receipts.set(first.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    expect(series.running).toBe(true)
    expect(series.outcomes.map((row) => row.ticket.path)).toEqual([first.path])
    expect(returning.origin).toMatchObject({ contextId: id, entered: true })
  })

  it('setzt eine angehaltene Serie beim Einzelaufruf ihres Tickets nicht fort', async () => {
    const { view, series } = await startFromTab()
    await view.navigate({ type: 'workContext', id })
    expect(series.running).toBe(false)
    useWorkflowNavigationStore().openReview(first.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    expect(series.running).toBe(false)
    useReviewActionsStore().receipts.set(first.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'features' }))
    expect(series.current?.path).toBe(second.path)
    expect(series.outcomes).toEqual([])
  })

  it('lässt nach der letzten Einzelentscheidung keine leere fortsetzbare Serie zurück', async () => {
    const view = useViewStore()
    const series = useReviewSeriesStore()
    series.start([first])
    useWorkflowNavigationStore().showFeatures()
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'features' }))
    useWorkflowNavigationStore().openReview(first.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    useReviewActionsStore().receipts.set(first.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'features' }))
    expect(series.current).toBeUndefined()
    expect(series.done).toBe(false)
    expect(series.count).toBe(0)
  })

  it('bleibt bei gescheitertem Start der Nacharbeit auf der Prüfseite', async () => {
    const { view, series } = await startFromTab()
    pauseAtSecondPoint()
    useWorkflowNavigationStore().openReview(second.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    useReviewActionsStore().receipts.set(second.path, { ...decided('failed'), kind: 'return' })
    await flushPromises()
    expect(view.view).toEqual({ kind: 'review', path: second.path })
    expect(series.count).toBe(1)
  })

  it('ein Urteil ändert keinen Arbeitsstand', async () => {
    const api = fakeApi()
    api.answer(workflow.decide, () => ({
      write: { kind: 'saved', ticket: { ...second, status: 'resolved' } },
      handedOff: true
    }))
    const { view } = await startFromTab()
    pauseAtSecondPoint()
    useWorkflowNavigationStore().openReview(second.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    const before = Object.entries(api.workContexts).map(([key, fn]) => [key, fn.mock.calls.length])
    await useReviewActionsStore().submit({
      ticket: second,
      action: { kind: 'accept' },
      start: false,
      notes: [],
      stand: '',
      warnings: []
    })
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'workContext', id }))
    const after = Object.entries(api.workContexts).map(([key, fn]) => [key, fn.mock.calls.length])
    expect(after.filter(([key, count], index) => count !== before[index]![1] && key !== 'list')).toEqual([])
  })

  it('kehrt nach der Einzelentscheidung zur Übersicht zurück, wenn der Arbeitsstand fehlt', async () => {
    const { view, returning } = await startFromTab()
    pauseAtSecondPoint()
    useWorkflowNavigationStore().openReview(second.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    useWorkContextsStore().contexts = []
    useReviewActionsStore().receipts.set(second.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'workContext' }))
    expect(returning.lost).toBe(true)
  })

  it('nimmt nach Pause und Fortsetzen der Führung das Urteil über A in die Serie auf und springt zu B (wie PR #68)', async () => {
    const view = useViewStore()
    const series = useReviewSeriesStore()
    series.start([first, second])
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    pauseAtSecondPoint()
    await flushPromises()
    expect(series.running).toBe(false)
    // „Fortsetzen“ der Führung auf derselben Prüfseite (`use-guided-review.ts` → `guide.start`).
    useGuideStore().start(first.path)
    await flushPromises()
    expect(series.running).toBe(true)
    useReviewActionsStore().receipts.set(first.path, decided())
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: second.path }))
    expect(series.outcomes.map((row) => row.ticket.path)).toEqual([first.path])
  })

  it('setzt eine nur einzeln geöffnete und pausierte Prüfung beim Fortsetzen der Führung nicht als Serie fort', async () => {
    const { view, series } = await startFromTab()
    await view.navigate({ type: 'workContext', id })
    useWorkflowNavigationStore().openReview(first.path)
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    pauseAtSecondPoint()
    await flushPromises()
    useGuideStore().start(first.path)
    await flushPromises()
    expect(series.running).toBe(false)
  })

  it('schließt die Bilanz einer Serie aus dem Backlog ins Feature Backlog (wie PR #68)', async () => {
    const view = useViewStore()
    const series = useReviewSeriesStore()
    series.start([first])
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
    useReviewActionsStore().receipts.set(first.path, decided())
    await vi.waitFor(() => expect(series.done).toBe(true))
    series.close()
    await vi.waitFor(() => expect(view.view).toEqual({ kind: 'features' }))
  })
})
