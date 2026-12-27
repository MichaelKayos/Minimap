import { computed, ref, shallowRef } from 'vue'
import type { GuidePoint } from '../workflow/guide-points'
import type { Ticket } from '../../../shared/workflow/model'
import { samePoint, type PointAsset } from '../../../shared/workflow/point-evidence'
import type { BugRequest } from '../../../shared/workflow/review-bug'
import type { GuidedReview } from './use-guided-review'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'

export function useReviewBug(props: { point: GuidePoint; ticket: Ticket; guide: GuidedReview }) {
  const writes = useReviewWritesStore()
  const draft = ref<BugRequest>()
  const assets = shallowRef<PointAsset[]>([])
  const busy = ref(false)
  const created = ref(false)
  const attempted = ref(false)
  const failure = ref<'changed' | 'asset' | 'invalid' | 'failed' | 'partial'>()
  const missingTitle = computed(() => attempted.value && !draft.value?.title.trim())
  const missingActual = computed(() => attempted.value && !draft.value?.actual.trim())
  async function open() {
    if (busy.value || draft.value) return
    const { point, ticket } = props
    attempted.value = false
    failure.value = undefined
    created.value = false
    assets.value = []
    const input = {
      requestId: crypto.randomUUID(),
      path: ticket.path,
      hash: ticket.hash,
      pointId: point.id,
      revision: point.revision,
      anchorKey: point.anchor.key,
      pointTitle: point.title,
      title: '',
      steps: '',
      expected: point.expected,
      actual: ''
    }
    draft.value = input
    busy.value = true
    try {
      const evidence = await api.workflow.pointEvidence(ticket.path)
      if ('reason' in evidence) {
        failure.value = 'asset'
        return
      }
      const items = evidence.entries.filter((item) => samePoint(item, input))
      assets.value = items.flatMap((item) => item.files)
      input.actual = items
        .map((item) => item.text)
        .filter(Boolean)
        .join('\n')
        .slice(0, 5000)
      draft.value = { ...input }
    } catch {
      failure.value = 'asset'
    } finally {
      busy.value = false
    }
  }
  async function markObjection(input: BugRequest) {
    const { guide } = props
    const current = guide.current
    if (!current || current.id !== input.pointId || current.revision !== input.revision) return false
    if (guide.objection(current)) return true
    return guide.object(input.title.trim() + ' · ' + input.actual.trim(), false)
  }
  async function submit() {
    const input = draft.value
    if (!input || busy.value) return
    attempted.value = true
    if (missingActual.value || missingTitle.value) return
    if (
      input.path !== props.ticket.path ||
      input.hash !== props.ticket.hash ||
      input.pointId !== props.point.id ||
      input.revision !== props.point.revision
    ) {
      failure.value = 'changed'
      return
    }
    busy.value = true
    try {
      if (!created.value) {
        const reply = await writes.reportBug({ ...input, title: input.title.trim(), actual: input.actual.trim() })
        if ('reason' in reply) {
          failure.value = reply.reason
          return
        }
        created.value = true
      }
      if (!(await markObjection(input))) {
        failure.value = 'partial'
        return
      }
      draft.value = undefined
    } catch {
      failure.value = created.value ? 'partial' : 'failed'
    } finally {
      busy.value = false
    }
  }
  return { open, submit, draft, assets, busy, created, missingTitle, missingActual, failure }
}
