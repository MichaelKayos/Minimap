import type { CheckPlan } from '../../../shared/workflow/check-plan'
import { computed, reactive, watch } from 'vue'
import { useRuleBasis } from './use-rule-basis'
import {
  planIndexes,
  repeatInput,
  repeatOptions,
  repetitions,
  runningReview,
  studioTarget
} from '../../../shared/workflow/repeat-check'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewOptions } from '../../../shared/workflow/review-overview'
import type { TicketChanges } from './use-ticket-changes'
import { api } from '../app/api'
import { useWorkflowRunsStore } from '../stores/workflow-runs'
import { useBrowserTabsStore } from '../stores/browser-tabs'
import { useCapabilitiesStore } from '../stores/capabilities'
import { useViewStore } from '../stores/view'
import { useVisualReviewStore } from '../stores/visual-review'

export function useRepeatChecks(
  props: { ticket: Ticket; options?: ReviewOptions | undefined },
  changes: Pick<TicketChanges, 'details' | 'selected'> & Partial<Pick<TicketChanges, 'fingerprint'>>
) {
  const runs = useWorkflowRunsStore()
  const view = useViewStore()
  const tabs = useBrowserTabsStore()
  const capabilities = useCapabilitiesStore()
  const localErrors = reactive(new Map<number, 'denied' | 'changed' | 'unavailable'>())
  const background = computed(() =>
    runs.background.filter((item) => item.path === props.ticket.path && item.hash === props.ticket.hash)
  )
  const pending = reactive(new Set<number>())
  const results = computed(() => repetitions(props.ticket, runs.items))
  const withBasis = useRuleBasis(results, () => changes.details)
  const errors = computed(() => {
    const messages = new Map(localErrors)
    for (const row of background.value) {
      if (
        row.state !== 'pending' &&
        results.value.get(row.index)?.input.head !== head.value &&
        !messages.has(row.index)
      )
        messages.set(row.index, row.state)
    }
    return messages
  })
  const options = computed(() => {
    const result = withBasis(repeatOptions(props.ticket, results.value.values(), props.options))
    if (
      pending.size ||
      background.value.some((row) => row.state === 'pending') ||
      runs.items.some(({ run }) => runningReview(run, props.ticket.path))
    )
      result.findings = [...(result.findings ?? []), 'running']
    return result
  })
  const head = computed(() => (changes.details?.uncommitted?.length === 0 ? changes.details.head : null))
  let generation = 0
  watch([() => props.ticket.path, () => props.ticket.hash], () => {
    generation++
    pending.clear()
    localErrors.clear()
  })
  function running(index: number) {
    return (
      pending.has(index) ||
      background.value.some((row) => row.index === index && row.state === 'pending') ||
      results.value.get(index)?.outcome === 'running'
    )
  }
  async function repeat(index: number) {
    if (running(index)) return
    const indexes = planIndexes(props.ticket, index)
    const input = repeatInput(props.ticket, indexes[0] ?? index, head.value)
    if (!input) return
    const request = generation
    for (const i of indexes) {
      pending.add(i)
      localErrors.delete(i)
    }
    const result = await runs.repeat(input)
    if (request !== generation) return
    for (const i of indexes) {
      pending.delete(i)
      if ('reason' in result)
        localErrors.set(
          i,
          result.reason === 'denied' ? 'denied' : result.reason === 'changed' ? 'changed' : 'unavailable'
        )
    }
  }
  /** Der Prüftab über `visual-check` (erweiterungen/36); ohne Anbieter (Studio aus) `unavailable`. */
  async function openStudio(index: number, request: number) {
    const check = capabilities.get('visual-check')
    if (!check) return localErrors.set(index, 'unavailable')
    const read = await check.approval()
    if (request !== generation) return
    const tab = studioTarget('value' in read ? read.value : null, props.ticket.sessions, Date.now())
    if (!tab || !tabs.tabs.some((item) => item.check && item.id === tab)) return localErrors.set(index, 'denied')
    await check.activate(tab)
  }
  async function openWorkflow(index: number, request: number, ref: { id: string; version: string }) {
    const doc = await api.workflows.version({ id: ref.id, version: ref.version })
    if (request !== generation) return
    if ('reason' in doc || !sameVersion(doc.definition, ref)) return localErrors.set(index, 'changed')
    await view.navigate({ type: 'workflows', definition: doc.file })
  }
  function sameVersion(a: { id: string; version?: string | undefined }, b: { id: string; version: string }) {
    return a.id === b.id && a.version === b.version
  }
  async function open(index: number) {
    const ref = props.ticket.criteria[index]?.plan?.reference
    if (ref) await openReference(index, ref)
  }
  async function navigateToCheck(index: number, request: number, ref: CheckPlan['reference']) {
    if (ref.kind === 'studio') await openStudio(index, request)
    if (ref.kind === 'workflow') await openWorkflow(index, request, ref)
  }
  async function openReference(index: number, ref: CheckPlan['reference']) {
    const request = generation
    localErrors.delete(index)
    try {
      await navigateToCheck(index, request, ref)
    } catch {
      if (generation === request) localErrors.set(index, 'unavailable')
    }
  }
  const compare = (index: number) =>
    useVisualReviewStore().begin(
      props.ticket,
      index,
      changes.selected
        ? { worktree: changes.selected.path, head: changes.details?.head ?? null, fingerprint: changes.fingerprint }
        : undefined
    )
  return reactive({ options, results, running, repeat, open, head, errors, compare })
}
export type RepeatChecks = ReturnType<typeof useRepeatChecks>
