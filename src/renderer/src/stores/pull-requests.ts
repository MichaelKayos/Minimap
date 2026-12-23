import { requestClient } from '../pull-requests/client'
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../app/api'
import type { PrSnapshot, PrAction, PrInspection, PrReason } from '../../../shared/pull-requests'
import { active, type Filter } from '../pull-requests/list'

export const usePullRequestsStore = defineStore('pull-requests', () => {
  const snapshot = shallowRef<PrSnapshot>()
  const inspection = shallowRef<PrInspection>()
  const items = computed(() => snapshot.value?.items ?? [])
  const id = ref<string>()
  const selected = computed(() => items.value.find((item) => item.id === id.value))
  const loading = ref(false)
  const inspecting = ref(false)
  const saving = ref(false)
  const problem = ref<PrReason>()
  const inspectionProblem = ref<PrReason>()
  const filter = ref<Filter>('all')
  const query = ref('')
  const context = ref('')
  const grouped = ref(false)
  const sort = ref<'rank' | 'assignee' | 'context' | 'name' | 'stage'>('rank')
  const stage = ref('')
  const assignee = ref('')
  const includeClosed = ref(false)
  const tab = ref<'overview' | 'development' | 'changes' | 'discussion' | 'review' | 'history'>('overview')
  const scroll = ref(0)
  const drafts = ref(new Map<string, string>())
  const creating = ref(false)
  const ranks = computed(() => new Map(items.value.filter(active).map((p, i) => [p.id, i + 1])))
  let read = 0
  let inspectionRead = 0
  function clearInspection() {
    inspectionRead++
    inspecting.value = false
    inspection.value = undefined
    inspectionProblem.value = undefined
  }
  async function inspect() {
    clearInspection()
    const target = id.value
    if (!target) return
    const version = inspectionRead
    inspecting.value = true
    try {
      const reply = await requestClient(api).inspect({ id: target })
      if (version !== inspectionRead) return
      if ('reason' in reply) inspectionProblem.value = reply.reason
      else inspection.value = reply.value
    } catch {
      if (version === inspectionRead) inspectionProblem.value = 'unavailable'
    } finally {
      if (version === inspectionRead) inspecting.value = false
    }
  }
  async function load() {
    if (saving.value) return
    const version = ++read
    loading.value = true
    problem.value = undefined
    try {
      const reply = await requestClient(api).list()
      if (version !== read) return
      if ('reason' in reply) problem.value = reply.reason
      else snapshot.value = reply.value
    } catch {
      if (version === read) problem.value = 'unavailable'
    } finally {
      if (version === read) loading.value = false
    }
  }
  async function change(action: PrAction) {
    if (!snapshot.value || saving.value || loading.value) return false
    saving.value = true
    problem.value = undefined
    try {
      const reply = await requestClient(api).change({ revision: snapshot.value.revision, action })
      if ('reason' in reply) {
        problem.value = reply.reason
        return false
      }
      snapshot.value = reply.value
      if (id.value && ['sync', 'merge', 'publish', 'push', 'remote', 'edit', 'dependencies'].includes(action.kind))
        void inspect()
      return true
    } catch {
      problem.value = 'unavailable'
      return false
    } finally {
      saving.value = false
    }
  }
  function open(next: string) {
    if (id.value === next) {
      tab.value = 'overview'
      return
    }
    creating.value = false
    tab.value = 'overview'
    id.value = next
    clearInspection()
  }
  function showList(contextId?: string) {
    creating.value = false
    id.value = undefined
    clearInspection()
    if (contextId !== undefined) {
      query.value = ''
      filter.value = 'all'
      stage.value = ''
      assignee.value = ''
      context.value = contextId
      scroll.value = 0
    }
  }
  return {
    snapshot,
    items,
    selected,
    id,
    loading,
    saving,
    inspecting,
    inspection,
    inspectionProblem,
    problem,
    load,
    change,
    open,
    showList,
    inspect,
    query,
    filter,
    context,
    grouped,
    sort,
    stage,
    assignee,
    includeClosed,
    tab,
    scroll,
    drafts,
    creating,
    ranks
  }
})
