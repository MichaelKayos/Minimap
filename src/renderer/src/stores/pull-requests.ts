import { requestClient } from '../pull-requests/client'
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import {
  checksBeforeResend,
  type PrSnapshot,
  type PrAction,
  type PrInspection,
  type PrReason
} from '../../../shared/pull-requests'
import { active, type Filter } from '../pull-requests/list'

/** Ein eigener Abbruch ist kein Problem. */
const shown = (reason: PrReason) => (reason === 'cancelled' ? undefined : reason)

export const usePullRequestsStore = defineStore('pull-requests', () => {
  const snapshot = shallowRef<PrSnapshot>()
  const inspection = shallowRef<PrInspection>()
  const items = computed(() => snapshot.value?.items ?? [])
  const id = ref<string>()
  const selected = computed(() => items.value.find((item) => item.id === id.value))
  const loading = ref(false)
  const inspecting = ref(false)
  const saving = ref(false)
  const syncing = ref(false)
  const fetching = ref(false)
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
  function cancel(read: Parameters<ReturnType<typeof requestClient>['cancel']>[0]) {
    void requestClient(api)
      .cancel(read)
      .catch((error: unknown) => reportError('Abruf abbrechen', error))
  }
  function clearInspection() {
    if (inspecting.value) cancel({ read: 'inspect', call: inspectionRead })
    inspectionRead++
    inspecting.value = false
    inspection.value = undefined
    inspectionProblem.value = undefined
  }
  /** Beendet den Abruf; der lokale Vergleich, der schon dasteht, bleibt. */
  function cancelInspection() {
    const shown = inspection.value
    clearInspection()
    inspection.value = shown
  }
  /** Was erst das Öffnen zeigt, gilt bis zum nächsten Abgleich auch in der Liste. */
  function learn(target: string, { signals }: PrInspection) {
    const now = snapshot.value
    if (!now || !signals) return
    snapshot.value = {
      ...now,
      items: now.items.map((pr) =>
        pr.id === target && pr.platform ? { ...pr, platform: { ...pr.platform, signals } } : pr
      )
    }
  }
  /** Der Vergleich aus lokalen Commits steht da, bis die Plattform antwortet, und bleibt, wenn sie es nicht tut. */
  async function compareLocally(target: string, version: number) {
    try {
      const reply = await requestClient(api).inspect({ id: target, call: version, local: true })
      if (version === inspectionRead && !inspection.value && 'value' in reply) inspection.value = reply.value
    } catch (error) {
      reportError('Lokaler Vergleich', error)
    }
  }
  async function inspect() {
    clearInspection()
    const target = id.value
    if (!target) return
    const version = inspectionRead
    inspecting.value = true
    // Vor der Veröffentlichung fragt Azure DevOps noch nach dem Konto; das kann dauern oder scheitern.
    if (selected.value?.platform ?? snapshot.value?.platform === 'azure-devops') void compareLocally(target, version)
    try {
      const reply = await requestClient(api).inspect({ id: target, call: version })
      if (version !== inspectionRead) return
      if ('reason' in reply) inspectionProblem.value = shown(reply.reason)
      else {
        inspection.value = reply.value
        learn(target, reply.value)
      }
    } catch {
      if (version === inspectionRead) inspectionProblem.value = 'unavailable'
    } finally {
      if (version === inspectionRead) inspecting.value = false
    }
  }
  async function load() {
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
  /** Ein neuerer Stand; eine Liste, die noch unterwegs ist, gilt damit nicht mehr. */
  function take(next: PrSnapshot) {
    read++
    loading.value = false
    snapshot.value = next
  }
  /** Sperrt nichts: Während des Abgleichs bleiben alle PRs änderbar. */
  async function sync() {
    if (!snapshot.value || syncing.value) return
    syncing.value = true
    problem.value = undefined
    try {
      const reply = await requestClient(api).sync()
      if ('reason' in reply) problem.value = shown(reply.reason)
      else {
        take(reply.value)
        if (id.value && !inspecting.value) void inspect()
      }
    } catch {
      problem.value = 'unavailable'
    } finally {
      syncing.value = false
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
      take(reply.value)
      if (id.value && ['merge', 'publish', 'push', 'remote', 'edit', 'dependencies'].includes(action.kind))
        void inspect()
      return true
    } catch {
      problem.value = checksBeforeResend(action) ? 'maybe-written' : 'unavailable'
      return false
    } finally {
      saving.value = false
    }
  }
  /** Holt fehlende Commits des offenen PRs mit Git und vergleicht neu. */
  async function fetchCommits() {
    const target = id.value
    if (!target || fetching.value) return
    fetching.value = true
    try {
      const reply = await requestClient(api).fetchCommits({ id: target })
      if (id.value !== target) return
      if ('reason' in reply) inspectionProblem.value = reply.reason
      else void inspect()
    } catch {
      if (id.value === target) inspectionProblem.value = 'unavailable'
    } finally {
      fetching.value = false
    }
  }
  function open(next: string) {
    creating.value = false
    if (id.value === next) {
      tab.value = 'overview'
      return
    }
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
    syncing,
    fetching,
    fetchCommits,
    sync,
    cancelSync: () => cancel({ read: 'sync' }),
    cancelInspection,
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
