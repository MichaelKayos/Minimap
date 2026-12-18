import { computed, reactive, ref, watch, type Ref } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewOverview, ReviewOptions } from '../../../shared/workflow/review-overview'
import type { ReviewFile } from '../git-bar/review-files'
import { guidePoints, type GuidePoint } from '../workflow/guide-points'
import { useReviewActionsStore } from '../stores/review-actions'
import { useGuideStore } from '../stores/guide'
import { m } from './use-i18n'
import type { TicketChanges } from './use-ticket-changes'
import type { TicketNotes } from './use-ticket-notes'
import type { ExtraChanges } from './use-extra-changes'

interface Input {
  ticket: () => Ticket
  original: Readonly<Ref<ReviewOverview>>
  changes: TicketChanges
  extras: ExtraChanges
  notes: TicketNotes
}

export function useGuidedReview({ ticket, original, changes, extras, notes }: Input) {
  const store = useGuideStore()
  const state = computed(() => store.of(ticket().path))
  const actions = useReviewActionsStore()
  const active = computed(() => store.requested === ticket().path && !actions.receipts.has(ticket().path))
  const paused = computed(() => state.value.paused)
  const busy = ref(false)
  const failed = ref(false)
  const file = ref<Pick<ReviewFile, 'path' | 'source'>>()
  const head = computed(() => (changes.details?.uncommitted?.length === 0 ? (changes.details.head ?? null) : null))
  // Ohne lesbaren Patch darf eine neue Lesung keine älteren Belege übernehmen.
  const revision = computed(() => (changes.partial ? 'unknown:' + crypto.randomUUID() : changes.fingerprint))
  const points = computed(() =>
    guidePoints(
      ticket(),
      original.value,
      head.value,
      extras.open,
      changes.details ? undefined : changes.label,
      revision.value
    )
  )
  const index = computed(() =>
    Math.max(
      0,
      points.value.findIndex((p) => p.id === state.value.pointId)
    )
  )
  const decision = computed(() => state.value.decision || !points.value.length)
  const current = computed(() => (decision.value ? undefined : points.value[index.value]))
  const last = computed(() =>
    Math.max(
      0,
      points.value.findIndex((p) => p.id === state.value.last)
    )
  )
  const diff = computed(() => state.value.diff)
  const scroll = computed(() => state.value.scroll)
  function rememberScroll(top: number) {
    state.value.scroll = top
  }
  const started = computed(() => state.value.started)
  function key(point: GuidePoint) {
    return JSON.stringify([
      changes.selected?.path,
      point.id,
      point.confirmation ?? [point.revision, point.expected, point.observed]
    ])
  }
  function objection(point: GuidePoint) {
    return notes.notes.find(
      (n) =>
        n.kind === 'objection' &&
        n.status !== 'done' &&
        n.revision === point.revision &&
        'key' in n.anchor &&
        n.anchor.key === point.anchor.key
    )
  }
  function mark(point: GuidePoint) {
    return objection(point) ? 'flag' : (state.value.marks.get(key(point)) ?? 'pending')
  }
  function openDiff(target?: Pick<ReviewFile, 'path' | 'source'>) {
    file.value = target
    state.value.diff = true
  }
  function closeDiff() {
    state.value.diff = false
    file.value = undefined
  }
  function go(id: string) {
    const record = state.value
    record.last = current.value?.id ?? record.last
    record.decision = !id
    record.pointId = id
    failed.value = false
    closeDiff()
  }
  function move(direction: number) {
    if (paused.value || busy.value) return
    const target = points.value[decision.value && direction === -1 ? last.value : index.value + direction]
    if (target) go(target.id)
  }
  function advance() {
    go(points.value[index.value + 1]?.id ?? '')
  }
  function judge(result: 'later' | 'seen' | 'confirmed') {
    const point = current.value
    if (!point || busy.value || paused.value) return
    if (result === 'confirmed' && (!point.confirmation || objection(point))) return
    if (result !== 'seen' || mark(point) === 'pending') state.value.marks.set(key(point), result)
    advance()
  }
  function rememberObjection(point: GuidePoint, advanceAfter: boolean) {
    const id = key(point)
    state.value.marks.delete(id)
    state.value.objections.delete(id)
    if (advanceAfter && current.value?.id === point.id) advance()
  }
  /** Je Prüfpunkt und Text eine feste ID, damit ein erneuter Versuch die Beanstandung nicht doppelt anlegt. */
  const objectionIds = new Map<string, string>()
  async function object(text: string, advanceAfter = true) {
    const point = current.value
    if (!point || busy.value || paused.value || !text.trim() || objection(point)) return false
    busy.value = true
    const attempt = JSON.stringify([key(point), text.trim()])
    const id = objectionIds.get(attempt) ?? crypto.randomUUID()
    objectionIds.set(attempt, id)
    const saved = await notes.change({
      kind: 'create',
      id,
      note: { kind: 'objection', anchor: point.anchor, revision: point.revision, text: text.trim() }
    })
    busy.value = false
    failed.value = !saved
    if (saved) objectionIds.delete(attempt)
    if (saved) rememberObjection(point, advanceAfter)
    return saved
  }
  async function withdraw() {
    const item = current.value && objection(current.value)
    if (!item || busy.value) return
    busy.value = true
    failed.value = !(await notes.change({ kind: 'withdraw', id: item.id, version: item.version }))
    busy.value = false
  }
  function pause() {
    state.value.paused = true
  }
  function resume() {
    store.start(ticket().path)
  }
  function leave() {
    store.requested = ''
    state.value.paused = false
  }
  function toggle() {
    if (!active.value || paused.value) resume()
    else pause()
  }
  const observation = computed(() => (current.value ? (state.value.objections.get(key(current.value)) ?? '') : ''))
  function setObservation(text: string) {
    if (current.value) state.value.objections.set(key(current.value), text)
  }
  watch(
    () => ticket().path,
    () => {
      file.value = undefined
    }
  )
  return reactive({
    active,
    paused,
    scroll,
    started,
    points,
    index,
    current,
    decision,
    last,
    diff,
    file,
    failed,
    busy,
    mark,
    objection,
    observation,
    setObservation,
    rememberScroll,
    go,
    move,
    judge,
    object,
    withdraw,
    pause,
    resume,
    leave,
    toggle,
    openDiff,
    closeDiff
  })
}
export type GuidedReview = ReturnType<typeof useGuidedReview>

/** Die Entscheidung wertet manuelle Belege wie jeden anderen Beleg für genau diesen Stand aus. */
export function withConfirmations(options: ReviewOptions, guide: GuidedReview, ticket: Ticket, head: string | null) {
  const checks = new Map(options.checks)
  for (const point of guide.points) {
    if (!point.confirmation || point.index === undefined || guide.mark(point) !== 'confirmed') continue
    const criterion = ticket.criteria[point.index]
    if (criterion === undefined) continue
    checks.set(criterion, [
      ...(checks.get(criterion) ?? []),
      { source: 'human', commit: head, text: m().workflow.guide.human, outcome: 'passed' }
    ])
  }
  return { ...options, checks }
}
