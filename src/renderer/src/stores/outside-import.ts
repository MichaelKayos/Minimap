import type { report } from '../../../shared/import-report'
import { defineStore } from 'pinia'
import { decisions, createRows, type PlanRow } from '../outside-import/plan'
import { computed, shallowRef, onScopeDispose, ref, watch, toRaw } from 'vue'
import {
  defaultImportOptions,
  type ImportRun,
  type ImportState,
  type ImportReason,
  type ImportResult
} from '../../../shared/outside-import'
import { api } from '../app/api'
export const useImportStore = defineStore('outside-import', () => {
  const options = ref(defaultImportOptions())
  const source = ref<{ token: string; sources: string[] }>()
  const reason = ref<ImportReason>()
  const busy = ref(false)
  async function request<T>(operation: Promise<ImportResult<T>>) {
    try {
      const result = await operation
      if ('value' in result) return result.value
      reason.value = result.reason
    } catch {
      reason.value = 'io'
    }
    return undefined
  }
  async function select(
    kind: 'files' | 'folders' | 'paths' | 'repeat',
    paths: string[] = [],
    target?: string,
    id = ''
  ) {
    if (busy.value) return
    busy.value = true
    reason.value = undefined
    const selection = await request(api.outsideImport.select({ kind, paths, id }))
    if (selection) {
      scanId.value = ''
      history.value = false
      source.value = selection
      if (target !== undefined) options.value.target = target
    }
    busy.value = false
    return selection
  }
  const scanId = ref('')
  const rows = ref<PlanRow[]>([])
  const scanning = ref(false)
  const partial = ref(false)
  let generation = 0
  let debounce: ReturnType<typeof setTimeout> | undefined
  function clear() {
    clearTimeout(debounce)
    debounce = undefined
    generation++
    if (scanId.value) void request(api.outsideImport.control({ id: scanId.value, action: 'discard' }))
    scanId.value = ''
    rows.value = []
    partial.value = false
    scanning.value = false
  }
  watch(source, clear, { flush: 'sync' })
  watch(
    options,
    () => {
      const active = !!scanId.value || scanning.value || !!debounce
      clear()
      if (active) debounce = setTimeout(() => void preview(), 350)
    },
    { deep: true, flush: 'sync' }
  )
  onScopeDispose(() => clearTimeout(debounce))
  async function preview() {
    if (!source.value || busy.value) return
    clear()
    reason.value = undefined
    scanning.value = true
    const current = generation
    const id = await request(api.outsideImport.scan({ token: source.value.token, options: toRaw(options.value) }))
    if (current !== generation) {
      if (id) void request(api.outsideImport.control({ id, action: 'discard' }))
      return
    }
    if (id) {
      scanId.value = id
      await readPages(id)
    }
    if (current === generation) scanning.value = false
  }
  async function readPages(id: string) {
    while (scanId.value === id) {
      const page = await request(api.outsideImport.page({ id, offset: rows.value.length }))
      if (scanId.value !== id) return
      if (!page) {
        clear()
        return
      }
      partial.value ||= page.partial
      rows.value.push(...createRows(page.items, options.value.conflict))
      if (page.done) return
      await new Promise((resolve) => setTimeout(resolve, page.items.length ? 0 : 80))
    }
  }
  const state = shallowRef<ImportState>()
  const choices = computed(() => decisions(rows.value))
  const pending = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  function stop() {
    revision++
    clearTimeout(timer)
  }
  onScopeDispose(stop)
  // Während des Kopierens nur die Zähler abfragen. Die Historie mit allen
  // Pfaden wird erst nach Abschluss wieder gebraucht.
  const progress = shallowRef<{ id: string; counts: ReturnType<typeof report> }>()
  async function updateProgress(id: string, current: number) {
    const counts = await api.outsideImport.progress({ id }).catch(() => null)
    if (current !== revision) return
    if (!counts) return refresh()
    progress.value = { id, counts }
    timer = setTimeout(() => void updateProgress(id, current), 600)
  }
  async function refresh() {
    stop()
    const current = revision
    const result = await request(api.outsideImport.state())
    if (current !== revision) return
    if (!result) {
      pending.value = ''
      return
    }
    progress.value = undefined
    state.value = result
    if (result.runs.some((run) => run.id === pending.value)) pending.value = ''
    const id = pending.value || result.runs.find((run) => run.status === 'running')?.id
    if (id) timer = setTimeout(() => void updateProgress(id, current), 600)
  }
  async function start() {
    if (!choices.value?.length || scanning.value || busy.value) return
    busy.value = true
    reason.value = undefined
    const id = await request(api.outsideImport.start({ id: scanId.value, decisions: choices.value }))
    if (id) {
      pending.value = id
      scanId.value = ''
      source.value = undefined
      await refresh()
    }
    busy.value = false
  }
  async function control(id: string, action: 'cancel' | 'resume' | 'undo' | 'removeProfile') {
    if (busy.value) return
    busy.value = true
    reason.value = undefined
    const ok = await request(api.outsideImport.control({ id, action }))
    await refresh()
    if (ok && action === 'resume') {
      clearTimeout(timer)
      timer = setTimeout(() => void refresh(), 600)
    }
    busy.value = false
  }
  const history = ref(false)
  const focusRun = ref<string>()
  const origins = computed(() => {
    const map = new Map<string, { id: string; source: string }>()
    for (const run of state.value?.runs ?? []) {
      for (const item of run.items) {
        if (item.status === 'copied' && !map.has(item.target)) map.set(item.target, { id: run.id, source: item.source })
      }
    }
    return map
  })
  const shown = computed(() => {
    const runs = state.value?.runs ?? []
    if (!history.value) return runs.filter((run, index) => index === 0 || run.status === 'running')
    return focusRun.value ? runs.filter((run) => run.id === focusRun.value) : runs
  })
  async function repeat(run: ImportRun) {
    if (await select('repeat', [], undefined, run.id)) {
      options.value = structuredClone(run.options)
      await preview()
    }
  }
  async function saveProfile(id: string, name: string, global: boolean) {
    reason.value = undefined
    const saved = await request(api.outsideImport.saveProfile({ id, name, global, options: toRaw(options.value) }))
    if (saved) await refresh()
    return saved
  }
  async function setBudget(bytes: number) {
    reason.value = undefined
    if (await request(api.outsideImport.budget({ bytes }))) await refresh()
  }
  const attention = computed(
    () =>
      !!reason.value ||
      (!scanning.value && choices.value === undefined) ||
      !!state.value?.runs.some((run) => run.status === 'interrupted' || run.status === 'partial')
  )
  return {
    attention,
    progress,
    saveProfile,
    setBudget,
    history,
    origins,
    focusRun,
    shown,
    repeat,
    state,
    pending,
    refresh,
    start,
    control,
    choices,
    scanId,
    rows,
    partial,
    scanning,
    clear,
    preview,
    options,
    source,
    reason,
    busy,
    select,
    request
  }
})
