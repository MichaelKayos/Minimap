import { computed, shallowRef, watch, ref, onScopeDispose } from 'vue'
import { useIndependentReviewStore } from '../stores/independent-review'
import { useReviewChatStore } from '../stores/review-chat'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { api } from '../app/api'
import { compareAssignment } from '../../../shared/workflow/assignment'
import { reviewOverview, type ReviewOptions } from '../../../shared/workflow/review-overview'
import type { Ticket } from '../../../shared/workflow/model'
import { useTicketNotes } from './use-ticket-notes'
import { useExtraChanges } from './use-extra-changes'
import { useTicketChanges } from './use-ticket-changes'
import { useGuidedReview, withConfirmations } from './use-guided-review'
import { useRepeatChecks } from './use-repeat-checks'
import { useRecheck } from './use-recheck'
import { usePluginSlotsStore } from '../stores/plugin-slots'

type AssignmentView = Awaited<ReturnType<typeof api.workflow.assignment>>
export function useReviewOverview(
  props: { ticket: Ticket; options?: ReviewOptions | undefined },
  notesOpen: () => boolean,
  mode: 'review' | 'preview' = 'review'
) {
  const independent = useIndependentReviewStore()
  const preview = shallowRef<ReviewOptions['independent']>()
  const refresh = ref(0)
  if (mode === 'preview')
    onScopeDispose(
      independent.onChanged((path) => {
        if (!path || path === props.ticket.path) refresh.value++
      })
    )
  const sessions = useWorkflowSessionsStore()
  const chats = useReviewChatStore()
  const question = computed(() => chats.waiting(props.ticket.path)[0])
  const waiting = computed(() => {
    const running = sessions.runningSessionOf(props.ticket)
    return running?.status === 'needs-you' ? running : undefined
  })
  const changes = useTicketChanges(() => props.ticket)
  const repeats = useRepeatChecks(props, changes)
  const scope = shallowRef<AssignmentView>()
  watch(
    [() => props.ticket.path, () => props.ticket.hash, () => changes.selected, refresh] as const,
    async ([path], _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      scope.value = undefined
      if (mode === 'preview') {
        preview.value = undefined
        const report = await api.workflow.independentReview(path).catch(() => undefined)
        if (!live) return
        preview.value = report
      }
      const result = await api.workflow.assignment(path).catch(() => undefined)
      if (live) scope.value = result ?? { original: null, current: null }
    },
    { immediate: true }
  )
  const differences = computed(() => {
    const value = scope.value
    return value?.original && value.current ? compareAssignment(value.original, value.current) : []
  })
  const notes = useTicketNotes(
    () => props.ticket,
    () => (notesOpen() ? changes : undefined)
  )
  const recheck = useRecheck(() => props.ticket, notes, changes, mode)
  const extras = useExtraChanges(() => props.ticket, scope, changes, notes)
  const unresolvedRevision = computed(() => recheck.unavailable || (recheck.latest && !recheck.files))
  const options = computed<ReviewOptions>(() => {
    const findings = [...(repeats.options.findings ?? [])]
    if (waiting.value || question.value) findings.push('question')
    if (extras.open.length) findings.push('unassigned')
    if (recheck.ready.length || recheck.open.length) findings.push('correction')
    if (unresolvedRevision.value) findings.push('unknown')
    return { ...repeats.options, independent: mode === 'preview' ? preview.value : independent.state, findings }
  })
  const original = computed(() =>
    reviewOverview(props.ticket, changes.details ?? null, differences.value.length > 0, options.value)
  )
  const guide = useGuidedReview({ ticket: () => props.ticket, original, changes, extras, notes })
  const model = computed(() => {
    const confirmed = withConfirmations(options.value, guide, props.ticket, changes.details?.head ?? null)
    return reviewOverview(props.ticket, changes.details ?? null, differences.value.length > 0, confirmed)
  })
  const shownScope = computed(() =>
    scope.value?.original || !recheck.original
      ? scope.value
      : { original: recheck.original, current: scope.value?.current ?? null }
  )
  // Die Änderungen des Tickets zeigt die Erweiterung Git (`panes`, architecture/134); ohne sie fehlt die Ansicht.
  const slots = usePluginSlotsStore()
  const changesView = computed(() => slots.panes.ticketChanges)
  return {
    scope: shownScope,
    differences,
    model,
    changes,
    waiting,
    question,
    extras,
    notes,
    repeats,
    guide,
    recheck,
    changesView
  }
}
