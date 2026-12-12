import { defineStore } from 'pinia'
import * as v from 'valibot'
import { computed, ref, shallowRef, watch } from 'vue'
import { storedLayout, type StoredLayout } from '../../../shared/contract/stored-layout'
import {
  workspaceChange,
  type LayoutPreset,
  type SavedView,
  type WorkspaceChange,
  type WorkspaceDraft,
  type WorkspaceWrite
} from '../../../shared/contract/workspace-library'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useWorkspaceRestore } from '../composables/use-workspace-restore'
import { fromStored, toStored } from '../frame/layout-memory'
import { draftChanged, fillWorkspace, workspaceUsage } from '../frame/workspace-plan'
import { latest } from '../util/latest'
import { useLayoutMemoryStore } from './layout-memory'
import { useViewStore } from './view'
import { useViewHistoryStore } from './view-history'

type EntryKind = 'preset' | 'view'
type ApplyMode = 'keep' | 'empty'
type Failure = Extract<WorkspaceWrite, { ok: false }>['reason']
type Result =
  | WorkspaceWrite
  | { ok: false; reason: 'cancelled' | 'capacity' | 'draft-exists' | 'invalid-name' | 'invalid-layout' | 'busy' }

const ok = { ok: true } as const
const fail = <T extends Extract<Result, { ok: false }>['reason']>(reason: T) => ({ ok: false, reason }) as const
const usableName = (name: string): boolean => name.trim().length > 0 && name.trim().length <= 100
const same = (left: StoredLayout | undefined, right: StoredLayout | undefined): boolean =>
  JSON.stringify(left) === JSON.stringify(right)

/** Benannte Ansichten und der Vorlagenentwurf teilen nur den aktiven Workspace. */
export const useWorkspaceLibraryStore = defineStore('workspaceLibrary', () => {
  const view = useViewStore()
  const history = useViewHistoryStore()
  const memory = useLayoutMemoryStore()
  const resolve = useWorkspaceRestore()
  const presets = shallowRef<LayoutPreset[]>([])
  const views = shallowRef<SavedView[]>([])
  const draft = shallowRef<WorkspaceDraft | null>(null)
  const activeId = ref<string | null>(null)
  const ready = ref(false)
  const pending = ref(false)
  const loadFailure = ref<Failure>()
  const lastSent = new Map<string, StoredLayout>()
  const nextLoad = latest()
  const nextPresetRead = latest()
  let persistedDraftId: string | undefined
  let retryDraft: { original: WorkspaceDraft; previous: WorkspaceDraft | null } | undefined
  let hydrated = Promise.resolve(false)
  let requests: Promise<unknown> = Promise.resolve()

  const presetOf = (id: string) => presets.value.find((entry) => entry.id === id)
  const viewOf = (id: string) => views.value.find((entry) => entry.id === id)
  const find = (id: string | null): SavedView | WorkspaceDraft | undefined =>
    !id ? undefined : draft.value?.id === id ? draft.value : viewOf(id)
  const activeName = computed(() => find(activeId.value)?.name)
  const layoutNow = () => (view.arrangement ? toStored(view.arrangement, true) : undefined)

  function write(change: WorkspaceChange): Promise<Result> {
    if (!v.is(workspaceChange, change)) return Promise.resolve(fail('invalid-layout'))
    const result = requests.then(() => api.app.changeWorkspace(change)).catch(() => fail('io'))
    requests = result
    return result
  }

  async function whileReady(run: () => Promise<Result>): Promise<Result> {
    if (!ready.value || pending.value) return fail('busy')
    pending.value = true
    try {
      return await run()
    } finally {
      pending.value = false
    }
  }

  function updateView(entry: SavedView): void {
    views.value = views.value.some(({ id }) => id === entry.id)
      ? views.value.map((view) => (view.id === entry.id ? entry : view))
      : [entry, ...views.value]
  }

  function capture(): Promise<Result> | undefined {
    if (!ready.value) return
    const id = activeId.value
    if (id === null) {
      memory.capture(view.arrangement)
      return
    }
    const entry = find(id)
    if (!entry || view.newSessionShown) return
    const layout = layoutNow() ?? { root: { kind: 'pane' }, active: 0, ...(entry.layout.fixed && { fixed: true }) }
    if (!v.is(storedLayout, layout)) return
    const isDraft = 'presetId' in entry
    if (!same(entry.layout, layout)) {
      if (isDraft) draft.value = { ...entry, layout }
      else updateView({ ...entry, layout })
    }
    if (same(lastSent.get(id), layout) || (isDraft && persistedDraftId !== id)) return
    lastSent.set(id, layout)
    return write({ kind: isDraft ? 'update-draft' : 'update-view', id, layout }).then((result) => {
      if (!result.ok && lastSent.get(id) === layout) lastSent.delete(id)
      return result
    })
  }

  async function persistDraft(): Promise<Result> {
    if (retryDraft) {
      const { original, previous } = retryDraft
      // Dieselbe Anfrage darf nach einem verlorenen Ergebnis erneut geschrieben werden.
      const result = await write({ kind: 'open-draft', draft: original, ...(previous && { previousId: previous.id }) })
      if (!result.ok) return result
      persistedDraftId = original.id
      retryDraft = undefined
      lastSent.set(original.id, original.layout)
    }
    return (await capture()) ?? ok
  }

  /** Ein veraltetes Ergebnis aus Datei- oder Session-Abfragen wechselt keine Ansicht. */
  function stillHere(): () => boolean {
    const { arrangement, view: page, maximized } = view
    const id = activeId.value
    return () =>
      view.arrangement === arrangement && view.view === page && view.maximized === maximized && activeId.value === id
  }

  async function reopen(): Promise<Result> {
    if (!(await view.navigate({ type: 'workspace' }))) return fail('cancelled')
    return draft.value?.id === activeId.value ? persistDraft() : ok
  }

  async function select(id: string | null): Promise<Result> {
    const sameView = id === activeId.value
    const entry = find(id)
    if (id && !entry) return fail('not-found')
    const stored = entry?.layout ?? memory.remembered
    if (sameView && (view.arrangement || !stored)) return reopen()
    const valid = stillHere()
    const facts = stored ? await resolve(stored) : undefined
    const uncertain = id === null && !!facts?.sessionListFailed
    const target = stored && facts ? fromStored(stored, 1, facts.resolve, !!entry || uncertain) : undefined
    const switched = await view.switchWorkspace(target, {
      history: 'reset',
      valid,
      onCommit: () => {
        if (!sameView) void capture()
        if (uncertain) memory.preserveProjection(target)
        activeId.value = id
      }
    })
    if (!switched) return fail('cancelled')
    if (retryDraft?.original.id === id) return persistDraft()
    return sameView ? ok : write({ kind: 'activate', id })
  }

  const openView = (id: string | null): Promise<Result> => whileReady(() => select(id))

  /** Die Hauptaktion öffnet erst den geladenen Arbeitsstand. */
  async function openActive(): Promise<Result> {
    if (!ready.value && !(await hydrated)) return fail('cancelled')
    return openView(activeId.value)
  }

  function presetUsage(id: string) {
    const preset = presetOf(id)
    if (!preset) return undefined
    const currentDraft = draft.value
    const layout = currentDraft?.id === activeId.value ? layoutNow() : undefined
    return {
      ...workspaceUsage(preset.layout, view.arrangement),
      replacesDraft: !!currentDraft && draftChanged({ ...currentDraft, layout: layout ?? currentDraft.layout })
    }
  }

  function applyPreset(id: string, mode: ApplyMode, replaceDraft = false): Promise<Result> {
    return whileReady(async () => {
      const preset = presetOf(id)
      if (!preset) return fail('not-found')
      const initial: StoredLayout = { ...preset.layout, fixed: true }
      const source = view.arrangement
      const layout = mode === 'keep' && source ? fillWorkspace(initial, source) : initial
      if (!layout) return fail('capacity')
      const previous = draft.value
      if (previous?.id === activeId.value && previous.presetId === id && same(layoutNow(), layout))
        return select(previous.id)
      if (!replaceDraft && presetUsage(id)?.replacesDraft) return fail('draft-exists')
      const next = { id: crypto.randomUUID(), name: preset.name, presetId: id, initial, layout }
      return applyDraft(next)
    })
  }

  async function applyDraft(next: WorkspaceDraft): Promise<Result> {
    const target = fromStored(next.layout, 1, (content) => content, true)
    const switched = await view.switchWorkspace(target, {
      onCommit: () => {
        void capture()
        const previous = retryDraft ? retryDraft.previous : draft.value
        retryDraft = { original: next, previous }
        draft.value = next
        activeId.value = next.id
      }
    })
    return switched ? persistDraft() : fail('cancelled')
  }

  function saveView(name: string): Promise<Result> {
    return whileReady(async () => {
      if (!usableName(name)) return fail('invalid-name')
      const layout = layoutNow()
      if (!layout) return fail('invalid-layout')
      void capture()
      const entry = { id: crypto.randomUUID(), name: name.trim(), layout }
      const fromDraft = activeId.value !== null && activeId.value === draft.value?.id
      const draftId = fromDraft && activeId.value === persistedDraftId ? persistedDraftId : undefined
      const result = await write({ kind: 'create-view', view: entry, ...(draftId && { draftId }) })
      if (!result.ok) return result
      void capture()
      updateView(entry)
      lastSent.set(entry.id, layout)
      if (fromDraft) {
        lastSent.delete(draft.value!.id)
        draft.value = retryDraft?.previous ?? null
        retryDraft = undefined
        if (draftId) persistedDraftId = undefined
      }
      activeId.value = entry.id
      view.retainWorkspaceSlots()
      history.recordWorkspace('reset', view.view, view.view)
      void capture()
      return result
    })
  }

  async function writePreset(entry: LayoutPreset, create: boolean): Promise<Result> {
    nextPresetRead()
    const result = await write({ kind: create ? 'create-preset' : 'update-preset', preset: entry })
    if (result.ok)
      presets.value = create
        ? [entry, ...presets.value]
        : presets.value.map((old) => (old.id === entry.id ? entry : old))
    return result
  }

  function createPreset(name: string, layout: StoredLayout): Promise<Result> {
    return whileReady(() =>
      usableName(name)
        ? writePreset({ id: crypto.randomUUID(), name: name.trim(), layout }, true)
        : Promise.resolve(fail('invalid-name'))
    )
  }

  function editPreset(id: string, name: string, layout?: StoredLayout): Promise<Result> {
    return whileReady(() => updatePreset(id, name, layout))
  }

  async function updatePreset(id: string, name: string, layout: StoredLayout | undefined): Promise<Result> {
    if (!usableName(name)) return fail('invalid-name')
    const old = presetOf(id)
    return old ? writePreset({ id, name: name.trim(), layout: layout ?? old.layout }, false) : fail('not-found')
  }

  function rename(kind: EntryKind, id: string, name: string): Promise<Result> {
    if (kind === 'preset') return editPreset(id, name)
    return whileReady(async () => {
      if (!usableName(name)) return fail('invalid-name')
      const result = await write({ kind: 'rename-view', id, name: name.trim() })
      const entry = viewOf(id)
      if (result.ok && entry) updateView({ ...entry, name: name.trim() })
      return result
    })
  }

  function duplicate(kind: EntryKind, id: string, name: string): Promise<Result> {
    return whileReady(async () => {
      if (!usableName(name)) return fail('invalid-name')
      void capture()
      const source = kind === 'preset' ? presetOf(id) : viewOf(id)
      if (!source) return fail('not-found')
      const entry = { ...source, id: crypto.randomUUID(), name: name.trim() }
      if (kind === 'preset') return writePreset(entry, true)
      const result = await write({ kind: 'create-view', view: entry, activate: false })
      if (result.ok) updateView(entry)
      return result
    })
  }

  function remove(kind: EntryKind, id: string): Promise<Result> {
    return whileReady(async () => {
      if (kind === 'preset') nextPresetRead()
      if (kind === 'view' && activeId.value === id) {
        const selected = await select(null)
        if (!selected.ok) return selected
      }
      const result = await write({ kind: kind === 'preset' ? 'delete-preset' : 'delete-view', id })
      if (result.ok) {
        if (kind === 'preset') presets.value = presets.value.filter((entry) => entry.id !== id)
        else views.value = views.value.filter((entry) => entry.id !== id)
        lastSent.delete(id)
      }
      return result
    })
  }

  /** Vorlagen können in einem anderen Ordnerfenster geändert worden sein. */
  async function refreshPresets(): Promise<void> {
    if (!ready.value || pending.value) return
    const latest = nextPresetRead()
    const result = await api.app.workspaceLibrary().catch(() => undefined)
    if (latest() && result?.ok) presets.value = result.library.presets
  }

  async function load(valid: () => boolean): Promise<void> {
    const read = await api.app.workspaceLibrary().catch(() => fail('io'))
    if (!valid()) return
    if (!read?.ok) {
      loadFailure.value = read?.reason ?? 'io'
      return
    }
    const saved = read.library
    presets.value = saved.presets
    views.value = saved.views
    draft.value = saved.draft
    persistedDraftId = saved.draft?.id
    for (const entry of [...saved.views, ...(saved.draft ? [saved.draft] : [])]) lastSent.set(entry.id, entry.layout)
    const entry = find(saved.active)
    if (!entry || view.arrangement) return
    const facts = await resolve(entry.layout)
    if (!valid() || view.arrangement) return
    activeId.value = entry.id
    view.offerRemembered(entry.layout, facts.resolve, true)
  }

  const follow = followOnce(() => {
    const valid = nextLoad()
    ready.value = false
    const loaded = load(valid)
    const readUnnamed = memory.follow({ ready: loaded, isUnnamed: () => activeId.value === null })
    hydrated = Promise.allSettled([loaded, readUnnamed]).then(() => {
      if (!valid()) return false
      ready.value = true
      return true
    })
    watch([() => view.arrangement, () => view.dividerMoving], () => {
      if (activeId.value !== null && !view.dividerMoving) void capture()
    })
    return [
      () => {
        nextLoad()
        nextPresetRead()
      }
    ]
  })

  return {
    presets,
    views,
    draft,
    activeId,
    activeName,
    ready,
    pending,
    loadFailure,
    follow,
    refreshPresets,
    openActive,
    openView,
    presetUsage,
    applyPreset,
    saveView,
    createPreset,
    editPreset,
    rename,
    duplicate,
    remove
  }
})
