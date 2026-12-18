import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import { useWorkflowStateStore } from './workflow-state'
import { useReviewActionsStore, type Receipt } from './review-actions'
import { useGuideStore } from './guide'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useViewStore } from './view'
import { useEnvironmentStore } from './environment'

interface Outcome {
  ticket: Ticket
  kind: Receipt['kind']
  quick: boolean
}
export const useReviewSeriesStore = defineStore('review-series', () => {
  const board = useWorkflowStateStore()
  const actions = useReviewActionsStore()
  const guide = useGuideStore()
  const navigation = useWorkflowNavigationStore()
  const view = useViewStore()
  const environment = useEnvironmentStore()
  const order = shallowRef<Ticket[]>([])
  const outcomes = shallowRef<Outcome[]>([])
  const current = computed(() => order.value[0])
  // Die Bilanz hängt am zuletzt entschiedenen Ticket und bleibt bis zum bewussten Schließen erreichbar.
  const resultAt = ref('')
  const showing = ref(false)
  const available = computed(() => new Set(board.reviewTickets.map((t) => t.path)))
  const viewing = (path?: string) => view.view.kind === 'review' && view.view.path === path
  const finished = computed(() => !!resultAt.value && showing.value && viewing(resultAt.value))
  const done = computed(() => !!resultAt.value && !current.value)
  const count = computed(() => outcomes.value.length + order.value.length)
  function resume() {
    const path = current.value?.path
    if (!path) return
    guide.start(path)
    navigation.openReview(path)
  }
  function reset() {
    order.value = []
    outcomes.value = []
    resultAt.value = ''
    showing.value = false
  }
  watch(() => environment.environment?.path, reset)
  function start(tickets: Ticket[]) {
    if (!tickets.length) return
    reset()
    order.value = tickets.filter((t) => available.value.has(t.path))
    for (const t of order.value) actions.receipts.delete(t.path)
    resume()
  }
  function defer() {
    const first = current.value
    if (!first || order.value.length < 2 || actions.busy.has(first.path)) return
    order.value = [...order.value.slice(1), first]
    resume()
  }
  function advance(first: Ticket, receipt?: Receipt) {
    if (receipt)
      outcomes.value = [...outcomes.value, { ticket: first, kind: receipt.kind, quick: receipt.quick === true }]
    order.value = order.value.slice(1).filter((t) => available.value.has(t.path))
    const here = viewing(first.path)
    if (current.value) {
      if (here) resume()
      return
    }
    resultAt.value = first.path
    showing.value = here
  }
  const ready = computed(() => !!board.snapshot && !!board.config)
  // Eine laufende Übergabe darf beim Wechsel der Spalte nicht als fremder Abschluss gelten.
  watch(
    () => {
      const path = current.value?.path
      if (!path) return
      return {
        path,
        receipt: actions.receipts.get(path),
        busy: actions.busy.has(path),
        eligible: !ready.value || available.value.has(path)
      }
    },
    (state) => {
      const first = current.value
      if (!state || !first || state.busy || state.receipt?.session === 'pending') return
      if (state.receipt || !state.eligible) advance(first, state.receipt)
    }
  )
  watch(
    () =>
      outcomes.value.find(
        (row) => row.quick && !actions.receipts.has(row.ticket.path) && available.value.has(row.ticket.path)
      ),
    (row) => {
      if (!row) return
      const follow = finished.value || viewing(current.value?.path)
      outcomes.value = outcomes.value.filter((item) => item !== row)
      order.value = [row.ticket, ...order.value]
      resultAt.value = ''
      showing.value = false
      if (follow) resume()
    }
  )
  // Wer die Bilanz verlässt, kehrt über „Ergebnisse ansehen“ zurück, nicht über das Ticket selbst.
  watch(
    () => viewing(resultAt.value),
    (here) => {
      if (!here) showing.value = false
    }
  )
  function inspect(path: string) {
    showing.value = false
    navigation.openReview(path)
  }
  function showResult() {
    if (!done.value) return
    showing.value = true
    navigation.openReview(resultAt.value)
  }
  function close() {
    reset()
    navigation.showFeatures()
  }
  return { start, resume, defer, current, outcomes, count, finished, done, inspect, showResult, close }
})
