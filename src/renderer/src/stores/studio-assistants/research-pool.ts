import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type {
  ResearchInsight,
  ResearchDraft,
  ResearchNote,
  ResearchResult
} from '../../../../shared/contract/research-pool'
import { api } from '../../app/api'
import { useEnvironmentStore } from '../environment'

type Refusal = Exclude<ResearchResult, { notes: ResearchNote[] }>

function failed(): Refusal {
  return { reason: 'failed' }
}

export const useResearchPoolStore = defineStore('research-pool', () => {
  const env = useEnvironmentStore()
  const path = computed(() => env.environment?.path)
  const visible = ref(false)
  const insights = shallowRef<ResearchInsight[]>([])
  const notes = shallowRef<ResearchNote[]>([])
  const error = ref<Refusal['reason']>()
  const pending = ref(false)
  const selected = shallowRef<ResearchNote>()
  const draft = ref<ResearchDraft>()
  const canSave = computed(() => Boolean(!pending.value && draft.value?.source.trim() && draft.value.text.trim()))
  const filter = ref('all')
  const filtered = computed(() =>
    notes.value.filter((n) => {
      if (filter.value === 'all') return true
      if (filter.value === 'unassigned') return !n.personaIds?.length
      return n.personaIds?.includes(filter.value)
    })
  )
  const linkError = ref<Refusal['reason']>()
  async function link(personaId: string, linked: boolean) {
    const environment = path.value
    const noteId = selected.value?.id
    if (!environment || !noteId || pending.value) return
    const request = turn
    pending.value = true
    linkError.value = undefined
    const result = await api.researchPool.link({ environment, noteId, personaId, linked }).catch(failed)
    if (request !== turn) return
    pending.value = false
    if ('reason' in result) {
      linkError.value = result.reason
      return
    }
    notes.value = result.notes
    selected.value = result.notes.find((n) => n.id === noteId)
  }
  watch(
    () => selected.value?.id,
    () => {
      linkError.value = undefined
    }
  )
  let turn = 0

  function reset(): void {
    ++turn
    filter.value = 'all'
    notes.value = []
    insights.value = []
    error.value = undefined
    draft.value = undefined
    selected.value = undefined
    pending.value = false
  }

  async function show(): Promise<void> {
    visible.value = true
    if (draft.value) return
    reset()
    const environment = path.value
    if (!environment) {
      error.value = 'unavailable'
      return
    }
    const request = turn
    pending.value = true
    const result = await api.researchPool.list({ environment }).catch(failed)
    if (request !== turn) return
    pending.value = false
    if ('reason' in result) error.value = result.reason
    else {
      notes.value = result.notes
      insights.value = result.insights ?? []
    }
  }

  function close(): void {
    visible.value = false
    reset()
  }

  watch(
    path,
    () => {
      if (visible.value) {
        draft.value = undefined
        void show()
      } else reset()
    },
    { flush: 'sync' }
  )

  async function save(): Promise<void> {
    const environment = path.value
    if (!environment || !draft.value || !canSave.value) return
    const request = turn
    pending.value = true
    error.value = undefined
    const result = await api.researchPool.create({ environment, ...draft.value }).catch(failed)
    if (request !== turn) return
    pending.value = false
    if ('reason' in result) {
      error.value = result.reason
      return
    }
    draft.value = undefined
    notes.value = result.notes
    selected.value = result.notes[0]
  }

  async function verifyQuote(value: string) {
    const environment = path.value
    const note = selected.value
    if (!environment || note?.kind !== 'interview' || !note.text.includes(value)) return false
    const result = await api.researchPool.list({ environment }).catch(failed)
    if ('reason' in result || selected.value !== note || environment !== path.value) return false
    const current = result.notes.find((item) => item.id === note.id)
    return current?.kind === 'interview' && current.text === note.text && current.source === note.source
  }
  async function saveInsight(text: string, noteIds: string[]) {
    const environment = path.value
    if (!environment || pending.value) return
    const request = turn
    pending.value = true
    const result = await api.researchPool.insight({ environment, text, noteIds: [...noteIds] }).catch(failed)
    if (request !== turn) return
    pending.value = false
    if ('reason' in result) return
    notes.value = result.notes
    insights.value = result.insights ?? []
    return insights.value[0]
  }
  return {
    insights,
    verifyQuote,
    saveInsight,
    visible,
    notes,
    error,
    pending,
    selected,
    draft,
    filter,
    filtered,
    link,
    linkError,
    canSave,
    show,
    close,
    save
  }
})
