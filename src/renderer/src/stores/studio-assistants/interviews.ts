import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { safeParse } from 'valibot'
import { interviewState, type InterviewFailure, type InterviewActor } from '../../../../shared/contract/interviews'
import { m } from '../../composables/use-i18n'
import { api } from '../../app/api'
import { mergeNotes, begin, emptyState, receive, respond } from '../../studio-assistants/interview'
import { useSidebarStore } from '../sidebar'
import { useDrawerStore } from '../drawer'
import { useEnvironmentStore } from '../environment'
import { STUDIO_PAGE } from '../../frame/studio-layout'
import { useViewStore } from '../view'

function failed(): InterviewFailure {
  return { reason: 'failed' }
}

export const useInterviewsStore = defineStore('interviews', () => {
  const env = useEnvironmentStore()
  const path = computed(() => env.environment?.path)
  const state = ref(emptyState())
  const selected = ref('')
  const current = computed(() => state.value.interviews.find((item) => item.id === selected.value))
  const actor = ref<InterviewActor>('alex')
  const visible = ref(false)
  const loaded = ref(false)
  const busy = ref('')
  const first = ref('')
  const error = ref<InterviewFailure['reason']>()
  const saveError = ref<InterviewFailure['reason']>()
  let revision = 0
  let generation = 0
  let writes = Promise.resolve(true)
  let loading: Promise<void> | undefined
  function reset() {
    ++generation
    writes = Promise.resolve(true)
    state.value = emptyState()
    selected.value = ''
    busy.value = ''
    first.value = ''
    actor.value = 'alex'
    loaded.value = false
    loading = undefined
    error.value = undefined
    saveError.value = undefined
    visible.value = false
  }
  watch(path, reset, { flush: 'sync' })

  async function read(environment: string, ticket: number) {
    error.value = undefined
    const data = await api.interviews.load({ environment }).catch(failed)
    if (generation !== ticket) return
    loading = undefined
    if ('reason' in data) {
      error.value = data.reason
      return
    }
    state.value = data.state
    revision = data.revision
    actor.value = data.state.defaultActor
    loaded.value = true
  }
  async function load() {
    if (!loaded.value && path.value) {
      loading ??= read(path.value, generation)
      await loading
    }
  }
  async function open(id = '') {
    const ticket = generation
    // Seite und Bereich gehören dem Studio (erweiterungen/36): nur beim Namen; läuft es nicht, öffnet nichts.
    if (!(await useViewStore().navigatePluginPage(STUDIO_PAGE)) || ticket !== generation) return
    if (!path.value) return
    const sidebar = useSidebarStore()
    const drawer = useDrawerStore()
    sidebar.setArea(path.value, STUDIO_PAGE)
    if (drawer.narrow) drawer.close()
    else if (sidebar.collapsed) sidebar.setCollapsed(false)
    visible.value = true
    await load()
    if (ticket !== generation) return
    select(id)
  }
  function select(id = '') {
    selected.value = id
    actor.value = state.value.defaultActor
    if (loaded.value) error.value = undefined
  }
  function persist() {
    const ticket = generation
    const environment = path.value
    writes = writes.then(async () => {
      if (ticket !== generation || !loaded.value || !environment) return false
      const snapshot = safeParse(interviewState, state.value)
      if (!snapshot.success) {
        saveError.value = 'invalid'
        return false
      }
      const result = await api.interviews.save({ environment, revision, state: snapshot.output }).catch(failed)
      if (ticket !== generation) return false
      if ('reason' in result) {
        saveError.value = result.reason
        return false
      }
      revision = result.revision
      saveError.value = undefined
      return true
    })
    return writes
  }
  async function prepare(id: string, ticket: number) {
    busy.value = id
    error.value = undefined
    const saved = await persist()
    if (ticket !== generation) return false
    if (!saved) busy.value = ''
    return saved
  }
  async function request(critique: boolean) {
    const t = current.value
    const environment = path.value
    if (!environment || !t || t.pending === critique || busy.value) return
    const ticket = generation
    if (!(await prepare(t.id, ticket))) return
    const result = await api.interviews.ask({ environment, id: t.id, revision, critique }).catch(failed)
    if (ticket !== generation) return
    busy.value = ''
    if ('reason' in result) {
      if (selected.value === t.id) error.value = result.reason
      return
    }
    if (critique) mergeNotes(t, result.reply.notes)
    else receive(t, result.reply, m().studioAssistants.interview.next)
    await persist()
  }
  const ask = () => request(false)
  const critique = () => request(true)
  function ensureInterview() {
    if (!current.value) {
      const t = begin(actor.value)
      state.value.interviews.unshift(t)
      selected.value = t.id
      first.value = ''
    }
    return current.value
  }
  async function send() {
    const text = (current.value?.unsent ?? first.value).trim()
    if (!loaded.value || !text || busy.value || current.value?.pending) return
    const t = ensureInterview()
    if (!t) return
    respond(t, text)
    if (t.pending) await ask()
    else await persist()
  }
  return {
    visible,
    state,
    first,
    actor,
    loaded,
    current,
    busy,
    error,
    saveError,
    load,
    select,
    open,
    persist,
    critique,
    send,
    ask
  }
})
