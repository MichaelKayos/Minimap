import { computed, ref, shallowRef, watch, onScopeDispose } from 'vue'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'
import { MAX_TICKET_IMAGE_BYTES } from '../../../shared/workflow/model'
import {
  samePoint,
  type PointEvidence,
  type EvidenceReply,
  type EvidenceChange
} from '../../../shared/workflow/point-evidence'
import { relativePath } from '../../../shared/workflow/paths'
import type { GuidePoint } from '../workflow/guide-points'

type Reason = Extract<EvidenceReply, { reason: string }>['reason']
type Target = PointEvidence['target']

/** Eingaben erfassen ihren Bezug vor dem Lesen der Bytes, auch beim Wechsel des Prüfpunkts. */
export function usePointEvidence(ticket: () => string, point: () => GuidePoint) {
  const writes = useReviewWritesStore()
  const target = ref<Target>('point')
  const entries = shallowRef<PointEvidence[]>([])
  const error = ref<Reason>()
  const busy = ref(false)
  const text = ref('')
  const scope = computed(() => ({
    path: ticket(),
    pointId: point().id,
    revision: point().revision,
    anchorKey: point().anchor.key,
    target: target.value
  }))
  const relevant = computed(() => entries.value.filter((item) => samePoint(item, scope.value)))
  const current = computed(() => relevant.value.find((item) => item.target === target.value))
  const count = computed(() => relevant.value.reduce((n, item) => n + item.files.length + Number(!!item.text), 0))
  const dirty = computed(() => text.value !== (current.value?.text ?? ''))
  let generation = 0
  let serial = Promise.resolve()
  function enqueue(work: () => Promise<void>) {
    serial = serial.then(work)
    return serial
  }
  function apply(result: EvidenceReply) {
    if ('reason' in result) error.value = result.reason
    else entries.value = result.entries
  }
  watch(
    [ticket, () => point().id, () => point().revision] as const,
    ([path]) => {
      const own = ++generation
      target.value = 'point'
      entries.value = []
      text.value = ''
      error.value = undefined
      busy.value = true
      void enqueue(async () => {
        try {
          const result = await api.workflow.pointEvidence(path)
          if (own !== generation || !result) return
          apply(result)
          text.value = current.value?.text ?? ''
        } catch {
          if (own === generation) error.value = 'failed'
        } finally {
          if (own === generation) busy.value = false
        }
      })
    },
    { immediate: true }
  )

  function send(changes: () => AsyncGenerator<EvidenceChange['change'] | Reason>) {
    const input = scope.value
    const own = generation
    busy.value = true
    error.value = undefined
    return enqueue(async () => {
      try {
        for await (const change of changes()) {
          if (typeof change === 'string') {
            if (own === generation) error.value = change
            continue
          }
          const result = await writes.changePointEvidence({ ...input, change })
          if (own === generation) apply(result)
        }
      } catch {
        if (own === generation) error.value = 'failed'
      } finally {
        if (own === generation) busy.value = false
      }
    })
  }
  function add(files: File[]) {
    return send(async function* () {
      for (const file of files) {
        const name = file.name
        if (!file.size || file.size > MAX_TICKET_IMAGE_BYTES) {
          yield 'size'
          continue
        }
        if (!name || name.length > 255 || name.includes('/') || relativePath(name) !== name) {
          yield 'invalid'
          continue
        }
        yield { kind: 'add', name, data: new Uint8Array(await file.arrayBuffer()) }
      }
    })
  }
  function remove(id: string) {
    return send(async function* () {
      yield { kind: 'remove', id }
    })
  }
  function save() {
    const value = text.value
    return send(async function* () {
      yield { kind: 'text', text: value }
    })
  }
  function select(next: Target) {
    if (busy.value || target.value === next) return
    if (dirty.value) void save()
    target.value = next
    text.value = current.value?.text ?? ''
  }
  onScopeDispose(() => {
    generation++
  })
  return { target, current, count, dirty, error, busy, text, select, add, remove, save }
}
