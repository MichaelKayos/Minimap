import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type {
  PersonaFailure,
  PersonaEvidence,
  PersonaDraft,
  PersonaItem,
  PersonaProfile,
  PersonaRevision,
  PersonaRelease
} from '../../../../shared/contract/personas'
import { api } from '../../app/api'
import { useEnvironmentStore } from '../environment'

function failed(): PersonaFailure {
  return { reason: 'failed' }
}

export const usePersonasStore = defineStore('personas', () => {
  const env = useEnvironmentStore()
  const path = computed(() => env.environment?.path)
  const items = shallowRef<PersonaItem[]>([])
  const problems = shallowRef<string[]>([])
  const selected = shallowRef<PersonaItem>()
  const draft = ref<PersonaProfile>()
  const release = ref<PersonaRelease>()
  const local = ref<PersonaEvidence>()
  const versions = shallowRef<Record<string, PersonaEvidence>>({})
  let reading: Promise<void> | undefined
  watch(
    selected,
    (item) => {
      versions.value = {}
      reading = undefined
      const environment = path.value
      if (!item || !environment) return
      reading = api.personas
        .evidence({ environment, id: item.profile.id })
        .catch(failed)
        .then((result) => {
          if (item !== selected.value || path.value !== environment) return
          if ('reason' in result) error.value = result.reason
          else versions.value = result.versions
        })
    },
    { flush: 'sync' }
  )
  function localCopy() {
    const value = local.value
    if (!value) return {}
    const { assessment, experiment, links } = value
    if (!assessment && !experiment && !Object.keys(links).length) return {}
    return { evidence: { assessment, experiment, links: { ...links } } }
  }
  let base: string | null = null
  const error = ref<PersonaFailure['reason']>()
  const pending = ref(false)
  const ready = computed(() => !release.value || !!release.value.rationale.trim())
  const canSave = computed(
    () => ready.value && !!draft.value && !pending.value && Object.values(draft.value).every((value) => value.trim())
  )
  let turn = 0

  function clear(): void {
    turn++
    items.value = []
    problems.value = []
    selected.value = undefined
    local.value = undefined
    draft.value = undefined
    release.value = undefined
    base = null
    pending.value = false
    error.value = undefined
  }
  watch(path, clear, { flush: 'sync' })

  async function load(): Promise<void> {
    if (draft.value) return
    clear()
    const environment = path.value
    if (!environment) {
      error.value = 'unavailable'
      return
    }
    const request = turn
    pending.value = true
    const result = await api.personas.list({ environment }).catch(failed)
    if (turn !== request) return
    pending.value = false
    if ('reason' in result) error.value = result.reason
    else {
      items.value = result.items
      problems.value = result.problems
    }
  }

  function history(item: PersonaItem): PersonaRevision[] {
    return (
      item.history ?? [
        { id: item.profile.id, origin: null, profile: item.profile, assumption: '', confidence: 'open', rationale: '' }
      ]
    )
  }
  async function edit(source?: PersonaRevision, replace?: PersonaDraft) {
    error.value = undefined
    const item = selected.value
    if (!item) {
      draft.value = { id: crypto.randomUUID(), name: '', role: '', goal: '', conditions: '' }
      return
    }
    const environment = path.value
    const revision = source ?? history(item).at(-1)
    if (!environment || !revision || pending.value) return
    const request = ++turn
    pending.value = true
    const result = await api.personas.local({ environment, id: item.profile.id }).catch(failed)
    await reading
    if (turn !== request || item !== selected.value) return
    pending.value = false
    if ('reason' in result) {
      error.value = result.reason
      return
    }
    return chooseDraft(item, revision, result.draft, !!source, replace)
  }
  function chooseDraft(
    item: PersonaItem,
    revision: PersonaRevision,
    saved: PersonaDraft | null,
    restoring: boolean,
    replace?: PersonaDraft
  ) {
    if (restoring && saved) {
      // Bei einem neuen Zwischenstand die Entscheidung erneut einholen.
      if (JSON.stringify(saved) !== JSON.stringify(replace)) return saved
      resume(item, revision, null)
      return
    }
    resume(item, revision, saved)
  }
  function resume(item: PersonaItem, revision: PersonaRevision, saved: PersonaDraft | null) {
    const source = saved ?? revision
    base = saved ? saved.version : item.version
    draft.value = { ...source.profile }
    release.value = {
      origin: saved ? saved.origin : revision.id,
      assumption: source.assumption,
      confidence: source.confidence,
      rationale: saved ? saved.rationale : ''
    }
    const previous = saved ? saved.evidence : versions.value[revision.id]
    local.value = previous
      ? { ...previous, links: { ...previous.links } }
      : { assessment: '', experiment: '', links: {} }
    if (item.version !== base) error.value = 'changed'
  }
  function keep(remove = false) {
    const environment = path.value
    const info = release.value
    if (!environment || !draft.value || !info || !base) return
    const request = turn
    const profile = { ...draft.value }
    return api.personas
      .local({
        environment,
        id: profile.id,
        draft: remove ? null : { ...info, version: base, profile, ...localCopy() }
      })
      .catch(failed)
      .then((result) => {
        if (turn === request && 'reason' in result) error.value = result.reason
        return !('reason' in result)
      })
  }
  watch(
    [draft, release, local],
    () => {
      if (!pending.value) void keep()
    },
    { deep: true }
  )
  function finish() {
    local.value = undefined
    draft.value = undefined
    release.value = undefined
    base = null
  }
  async function cancel() {
    if (pending.value) return
    const request = turn
    if (release.value && !(await keep(true))) return
    if (request !== turn) return
    finish()
    if (error.value) void load()
  }
  async function save(): Promise<void> {
    const environment = path.value
    if (!environment || !draft.value || !canSave.value) return
    const request = ++turn
    pending.value = true
    error.value = undefined
    const result = await api.personas
      .save({
        environment,
        profile: { ...draft.value },
        version: base,
        ...localCopy(),
        ...(release.value ? { release: { ...release.value } } : {})
      })
      .catch(failed)
    if (turn !== request) return
    if ('reason' in result) {
      pending.value = false
      error.value = result.reason
      return
    }
    if (result.evidenceLost) error.value = 'failed'
    else await keep(true)
    if (turn !== request) return
    pending.value = false
    items.value = [result, ...items.value.filter((item) => item.profile.id !== result.profile.id)]
    selected.value = result
    finish()
  }
  return {
    local,
    versions,
    release,
    history,
    items,
    problems,
    selected,
    draft,
    error,
    pending,
    canSave,
    load,
    edit,
    cancel,
    save
  }
})
