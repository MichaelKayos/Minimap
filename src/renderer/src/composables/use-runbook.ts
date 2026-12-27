import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'
import type { Ticket } from '../../../shared/workflow/model'
import type { RunbookStep, RunbookReply } from '../../../shared/workflow/runbook'
import { m } from './use-i18n'

type Failure = Extract<RunbookReply, { reason: string }>['reason']

/** Bleibt am Ticket, auch wenn gerade ein anderer Reiter sichtbar ist. */
export function useRunbook(ticket: () => Ticket | undefined) {
  const writes = useReviewWritesStore()
  const steps = shallowRef<RunbookStep[]>([])
  const query = ref('')
  const pending = ref(false)
  const picked = ref('')
  const version = ref('')
  const error = ref<Failure>()
  const busy = ref(false)
  const draft = ref<RunbookStep>()
  let request = 0
  const done = computed(() => steps.value.filter((s) => s.status === 'done').length)
  const visible = computed(() => {
    const words = m().workflow.runbook
    const needle = query.value.trim().toLowerCase()
    return steps.value
      .map((step, index) => ({ step, index }))
      .filter(({ step: s }) => {
        if (pending.value && s.status === 'done') return false
        return [s.name, words.types[s.type], words.states[s.status], s.command, s.environment, s.reference, s.details]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      })
  })
  const selected = computed(
    () =>
      visible.value.find((row) => row.step.id === picked.value)?.step ??
      visible.value.find((row) => row.step.status !== 'done')?.step ??
      visible.value[0]?.step
  )
  function choose(id: string) {
    picked.value = id
  }
  function setDraft(step?: RunbookStep) {
    draft.value = step
  }
  function search(text: string) {
    query.value = text
  }
  function showPending(value: boolean) {
    pending.value = value
  }
  function reset() {
    query.value = ''
    pending.value = false
  }
  async function apply(read: () => Promise<RunbookReply>) {
    const own = ++request
    busy.value = true
    try {
      const result = await read()
      if (own !== request) return false
      if ('reason' in result) {
        error.value = result.reason
        return false
      }
      steps.value = result.steps
      version.value = result.version
      error.value = undefined
      return true
    } catch {
      if (own === request) error.value = 'unavailable'
      return false
    } finally {
      if (own === request) busy.value = false
    }
  }
  function load() {
    const path = ticket()?.path
    if (path && !busy.value) return apply(() => api.workflow.runbook(path))
  }
  async function reveal(id: string) {
    if (!(await load()) || !steps.value.some((step) => step.id === id)) return false
    reset()
    choose(id)
    return true
  }
  let mounted = false
  function start() {
    mounted = true
    if (!version.value) void load()
  }
  watch(
    () => ticket()?.path,
    () => {
      request++
      busy.value = false
      version.value = ''
      steps.value = []
      draft.value = undefined
      error.value = undefined
      choose('')
      reset()
      if (mounted) void load()
    },
    { flush: 'sync' }
  )
  function edit(step?: RunbookStep) {
    draft.value = step
      ? { ...step }
      : {
          id: crypto.randomUUID(),
          type: 'manual',
          name: '',
          reference: '',
          environment: '',
          command: '',
          details: '',
          status: 'open'
        }
  }
  async function save(step: RunbookStep) {
    const path = ticket()?.path
    if (!path || !version.value || busy.value) return
    const updated = steps.value.slice()
    const at = updated.findIndex((s) => s.id === step.id)
    updated[at < 0 ? updated.length : at] = { ...step }
    if (await apply(() => writes.saveRunbook({ path, version: version.value, steps: updated }))) {
      if (draft.value) reset()
      draft.value = undefined
      choose(step.id)
    }
  }
  return reactive({
    steps,
    query,
    pending,
    version,
    busy,
    error,
    draft,
    done,
    visible,
    selected,
    choose,
    reveal,
    setDraft,
    search,
    showPending,
    reset,
    start,
    load,
    edit,
    save
  })
}
export type Runbook = ReturnType<typeof useRunbook>
