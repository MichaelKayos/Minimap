import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import { useWorkflowStateStore } from './workflow-state'
import { useReviewActionsStore, type Receipt } from './review-actions'
import { useGuideStore } from './guide'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useViewStore } from './view'
import { useEnvironmentStore } from './environment'
import { useReviewReturnStore } from './work-context-review-return'
import { resumedByGuide, stillRunning, seriesRemainder, settleInSeries } from '../workflow/series-flow'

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
  /**
   * Der Serienablauf läuft ausdrücklich (M15, Ticket 77; D52): nur nach „Prüfung starten“,
   * „Fortsetzen“ oder dem Sprung zum nächsten Ticket und nur, solange die Prüfseite dessen Ticket
   * zeigt. Pause, ein anderer Weg und ein Einzelaufruf halten die Serie an.
   */
  const running = ref(false)
  /** Die Pause der Führung hielt die laufende Serie an; ihr Fortsetzen lässt sie wieder laufen. */
  let held = false
  watch(
    () => view.view,
    (now) => {
      running.value = stillRunning(running.value, current.value?.path, now)
      if (!running.value && !(now.kind === 'review' && now.path === current.value?.path)) held = false
    }
  )
  watch(
    () => current.value && guide.lookup(current.value.path)?.paused,
    (paused) => {
      if (paused) {
        held ||= running.value
        running.value = false
        return
      }
      const head = current.value?.path
      if (resumedByGuide({ held, head, requested: guide.requested, view: view.view })) running.value = true
      held = false
    }
  )
  function resume() {
    const path = current.value?.path
    if (!path) return
    guide.start(path)
    running.value = true
    navigation.openReview(path)
  }
  function reset() {
    held = false
    order.value = []
    outcomes.value = []
    resultAt.value = ''
    showing.value = false
    running.value = false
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
  /** Ein Ticket der Serie mit abgeschlossener Entscheidung oder ohne Platz in der Prüfliste. */
  const settled = computed(() => {
    for (const [index, ticket] of order.value.entries()) {
      const receipt = actions.receipts.get(ticket.path)
      // Eine laufende Übergabe darf beim Wechsel der Spalte nicht als fremder Abschluss gelten.
      if (actions.busy.has(ticket.path) || receipt?.session === 'pending') continue
      if (receipt || (ready.value && !available.value.has(ticket.path))) return { ticket, head: index === 0, receipt }
    }
    return undefined
  })
  /** Nur aus der Serie nehmen: Was bleibt, wartet; die letzte Einzelentscheidung lässt keine leere Serie zurück. */
  function drop(ticket: Ticket, leave: boolean) {
    order.value = order.value.filter((item) => item.path !== ticket.path)
    const rest = seriesRemainder(order.value.length, outcomes.value.length)
    if (rest === 'none') reset()
    else if (rest === 'result' && !resultAt.value) resultAt.value = ticket.path
    // Erst hier geholt: Die Prüfliste rendert auch ohne Fenster (SSR), der Rückweg braucht eines.
    if (leave) useReviewReturnStore().leave()
  }
  watch(settled, (found) => {
    if (!found) return
    const step = settleInSeries({
      head: found.head,
      running: running.value,
      viewing: viewing(found.ticket.path),
      receipt: found.receipt
    })
    if (step.kind === 'advance') advance(found.ticket, found.receipt)
    else drop(found.ticket, step.leave)
  })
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
    useReviewReturnStore().leave()
  }
  return { start, resume, defer, current, outcomes, count, running, finished, done, inspect, showResult, close }
})
