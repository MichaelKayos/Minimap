import { defineStore } from 'pinia'
import * as v from 'valibot'
import { computed, ref, shallowRef, watch } from 'vue'
import { isDurable, storedLayout, type StoredLayout } from '../../../shared/contract/stored-layout'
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
import { withDisplacedBack } from '../frame/displaced'
import { fromStored, toStored } from '../frame/layout-memory'
import type { Tabs } from '../frame/tabs'
import { layoutOf } from '../frame/view-reducer'
import { draftChanged, fillWorkspace, workspaceUsage } from '../frame/workspace-plan'
import { latest } from '../util/latest'
import { useLayoutMemoryStore } from './layout-memory'
import { useViewStore } from './view'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'

type EntryKind = 'preset' | 'view'
type ApplyMode = 'keep' | 'empty'
type Failure = Extract<WorkspaceWrite, { ok: false }>['reason']
type Result =
  | WorkspaceWrite
  | { ok: false; reason: 'cancelled' | 'draft-exists' | 'invalid-name' | 'invalid-layout' | 'busy' }

const ok = { ok: true } as const
const fail = <T extends Extract<Result, { ok: false }>['reason']>(reason: T) => ({ ok: false, reason }) as const
const usableName = (name: string): boolean => name.trim().length > 0 && name.trim().length <= 100
/** Gleich heißt: derselbe Baum und dasselbe aktive Feld. Dauerhafte Plätze legt das Öffnen fest, nicht der Vergleich. */
const same = (left: StoredLayout | undefined, right: StoredLayout | undefined): boolean =>
  JSON.stringify(left && [left.root, left.active]) === JSON.stringify(right && [right.root, right.active])

/**
 * Die Bibliothek der Workspaces (app-rahmen/59, 93): gespeicherte Ansichten, der Vorlagenentwurf und die Vorlagen.
 * Ein gespeicherter Workspace öffnet als eigener Workspace-Tab oder bringt seinen Tab nach vorn; der aktive ist der
 * des vorderen Workspace-Tabs (`activeId`), und nur er merkt seine Änderungen.
 */
export const useWorkspaceLibraryStore = defineStore('workspaceLibrary', () => {
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()
  const memory = useLayoutMemoryStore()
  const resolve = useWorkspaceRestore()
  const presets = shallowRef<LayoutPreset[]>([])
  const views = shallowRef<SavedView[]>([])
  const draft = shallowRef<WorkspaceDraft | null>(null)
  /** Der gespeicherte Workspace (oder Entwurf) des vorderen Workspace-Tabs; `null`: Der Tab ist unbenannt. */
  const activeId = computed<string | null>(() => viewTabs.arrangementTab?.workspaceId ?? null)
  const ready = ref(false)
  const pending = ref(false)
  const loadFailure = ref<Failure>()
  const lastSent = new Map<string, StoredLayout>()
  const nextLoad = latest()
  const nextPresetRead = latest()
  let persistedDraftId: string | undefined
  /** Der zuletzt aktive gespeicherte Workspace laut Bibliothek; nur für einen alten Eintrag in `layouts.json`. */
  let lastActive: string | null = null
  let retryDraft: { original: WorkspaceDraft; previous: WorkspaceDraft | null } | undefined
  let hydrated = Promise.resolve(false)
  let requests: Promise<unknown> = Promise.resolve()

  const presetOf = (id: string) => presets.value.find((entry) => entry.id === id)
  const viewOf = (id: string) => views.value.find((entry) => entry.id === id)
  const find = (id: string | null): SavedView | WorkspaceDraft | undefined =>
    !id ? undefined : draft.value?.id === id ? draft.value : viewOf(id)
  const activeName = computed(() => find(activeId.value)?.name)
  /** Die Anordnung, wie der Nutzer sie eingerichtet hat: Was die Regel „ein Zuhause“ leerte, zählt mit (`displaced.ts`). */
  const layoutNow = () =>
    view.arrangement
      ? toStored(withDisplacedBack(view.arrangement, viewTabs.arrangementTab?.displaced), true)
      : undefined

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
    const id = activeId.value
    // Einen unbenannten Workspace-Tab merkt `layout-memory.ts` mit allen Tabs (app-rahmen/95).
    if (id === null || view.newSessionShown) return
    return captureOf(id, layoutNow())
  }

  /**
   * Ein Workspace-Tab dahinter änderte sich durch den Nutzer, etwa weil ein Feld aus ihm in einen anderen Tab zog
   * (app-rahmen/100): Die Bibliothek merkt es wie im vorderen. Neu aufgebaute Tabs (Neustart) schreiben nichts.
   */
  function captureHidden(now: Tabs, before: Tabs | undefined): void {
    const front = viewTabs.arrangementTab?.id
    for (const tab of now.list) {
      const old = before?.list.find(({ id }) => id === tab.id)
      if (tab.id === front || !tab.workspaceId || !old || old.view === tab.view || tab.view.kind !== 'open') continue
      void captureOf(tab.workspaceId, toStored(withDisplacedBack(tab.view.layout, tab.displaced), true))
    }
  }

  function captureOf(id: string, shown: StoredLayout | undefined): Promise<Result> | undefined {
    if (!ready.value) return
    const entry = find(id)
    if (!entry) return
    const layout = shown ?? {
      root: { kind: 'pane' },
      active: 0,
      ...(isDurable(entry.layout) && { durable: true })
    }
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
    const { arrangement, view: page } = view
    const { maximized } = viewPanes
    const id = activeId.value
    return () =>
      view.arrangement === arrangement &&
      view.view === page &&
      viewPanes.maximized === maximized &&
      activeId.value === id
  }

  async function reopen(): Promise<Result> {
    if (!(await view.navigate({ type: 'workspace' }))) return fail('cancelled')
    return draft.value?.id === activeId.value ? persistDraft() : ok
  }

  /**
   * Ein gespeicherter Workspace (Umschalter, Seitenleiste): Ist sein Tab offen, kommt er nach vorn; sonst öffnet er
   * als neuer Workspace-Tab rechts neben dem vorderen. Kein anderer Tab und kein Verlauf ändert sich. `null`: der
   * Bereich Workspace (`reopen`).
   */
  async function select(id: string | null): Promise<Result> {
    if (id === null) return reopen()
    const sameView = id === activeId.value
    const entry = find(id)
    if (!entry) return fail('not-found')
    const open = viewTabs.tabOfWorkspace(id)
    const opened = open ? await viewTabs.showTab(open.id) : await openAsTab(id, entry.layout)
    if (!opened) return fail('cancelled')
    if (retryDraft?.original.id === id) return persistDraft()
    return sameView ? ok : write({ kind: 'activate', id })
  }

  async function openAsTab(id: string, stored: StoredLayout): Promise<boolean> {
    const valid = stillHere()
    const facts = await resolve(stored)
    return viewTabs.openWorkspaceTab(id, fromStored(stored, 1, facts.resolve, true), valid)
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
      // Ältere Vorlagen tragen noch `fixed`; die Kopie schreibt nur `durable`.
      const { fixed: _legacy, ...geometry } = preset.layout
      const initial: StoredLayout = { ...geometry, durable: true }
      const source = view.arrangement
      const layout = mode === 'keep' && source ? fillWorkspace(initial, source) : initial
      const previous = draft.value
      if (previous?.id === activeId.value && previous.presetId === id && same(layoutNow(), layout))
        return select(previous.id)
      if (!replaceDraft && presetUsage(id)?.replacesDraft) return fail('draft-exists')
      const next = { id: crypto.randomUUID(), name: preset.name, presetId: id, initial, layout }
      return applyDraft(next)
    })
  }

  /** Der Entwurf kommt in den vorderen Workspace-Tab (sonst den zuletzt benutzten, sonst einen neuen) und gehört zu ihm. */
  async function applyDraft(next: WorkspaceDraft): Promise<Result> {
    const target = fromStored(next.layout, 1, (content) => content, true)
    const replaced = draft.value
    const switched = await view.switchWorkspace(target, {
      workspaceId: next.id,
      onCommit: () => {
        void capture()
        const previous = retryDraft ? retryDraft.previous : draft.value
        retryDraft = { original: next, previous }
        draft.value = next
      }
    })
    if (!switched) return fail('cancelled')
    if (replaced && replaced.id !== next.id) unlink(replaced.id)
    return persistDraft()
  }

  /** Der Tab eines gelöschten Workspace bleibt offen, mit seinen Feldern, und heißt wieder „Workspace n“. */
  function unlink(id: string): void {
    const tab = viewTabs.tabOfWorkspace(id)
    if (tab) viewTabs.linkTab(tab.id, undefined)
  }

  /** Die gespeicherte Form der Anordnung des Tabs `tab`. */
  function layoutOfTab(tab: number | undefined): StoredLayout | undefined {
    const shown = viewTabs.tabs.list.find(({ id }) => id === tab)
    const layout = shown?.kind === 'workspace' ? layoutOf(shown.view) : undefined
    return layout && toStored(layout, true)
  }

  /** Der Entwurf, zu dem der Tab gehört, und ob er schon auf der Platte steht. */
  function draftOfTab(tab: number): { id: string; persisted: boolean } | undefined {
    const linked = viewTabs.tabs.list.find(({ id }) => id === tab)?.workspaceId
    if (linked === undefined || linked !== draft.value?.id) return undefined
    return { id: linked, persisted: linked === persistedDraftId }
  }

  /** Der Entwurf ist als Ansicht gespeichert: Er geht, ein ersetzter kommt zurück. */
  function forgetSavedDraft({ id, persisted }: { id: string; persisted: boolean }): void {
    lastSent.delete(id)
    draft.value = retryDraft?.previous ?? null
    retryDraft = undefined
    if (persisted) persistedDraftId = undefined
  }

  /**
   * „Als Workspace speichern …“ und „Neuer Workspace …“: nimmt die Anordnung des Workspace-Tabs `tab` (ohne ihn den
   * vorderen) unter `name` in die Bibliothek; danach gehört der Tab zu ihm und merkt seine Änderungen selbst.
   */
  function saveView(name: string, tab = viewTabs.arrangementTab?.id): Promise<Result> {
    return whileReady(async () => {
      if (!usableName(name)) return fail('invalid-name')
      const layout = layoutOfTab(tab)
      if (tab === undefined || !layout) return fail('invalid-layout')
      void capture()
      const entry = { id: crypto.randomUUID(), name: name.trim(), layout }
      const fromDraft = draftOfTab(tab)
      const draftId = fromDraft?.persisted ? fromDraft.id : undefined
      const result = await write({ kind: 'create-view', view: entry, ...(draftId && { draftId }) })
      if (!result.ok) return result
      void capture()
      updateView(entry)
      lastSent.set(entry.id, layout)
      if (fromDraft) forgetSavedDraft(fromDraft)
      viewTabs.linkTab(tab, entry.id)
      viewPanes.retainWorkspaceSlots(tab)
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

  /**
   * Verwirft die ungespeicherte Ansicht; ist sie offen, wechselt die Ansicht vorher zur
   * Arbeitsanordnung. Auf der Platte steht dann noch der zuletzt geschriebene Entwurf, auch
   * wenn das Schreiben des neuen ausstand; den löscht `discard-draft`.
   */
  async function discardDraft(id: string): Promise<Result> {
    if (draft.value?.id !== id) return fail('not-found')
    const onDisk = persistedDraftId
    const result = onDisk ? await write({ kind: 'discard-draft', id: onDisk }) : ok
    if (!result.ok && result.reason !== 'not-found') return result
    draft.value = null
    retryDraft = undefined
    persistedDraftId = undefined
    lastSent.delete(id)
    return ok
  }

  /** Löscht einen Eintrag; ist ein Workspace als Tab offen, bleibt der Tab unbenannt offen (`unlink`). */
  function remove(kind: EntryKind | 'draft', id: string): Promise<Result> {
    return whileReady(async () => {
      if (kind === 'preset') nextPresetRead()
      const result = kind === 'draft' ? await discardDraft(id) : await write({ kind: `delete-${kind}`, id })
      if (!result.ok) return result
      if (kind === 'preset') presets.value = presets.value.filter((entry) => entry.id !== id)
      else if (kind === 'view') views.value = views.value.filter((entry) => entry.id !== id)
      lastSent.delete(id)
      if (kind !== 'preset') unlink(id)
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
    lastActive = saved.active
  }

  /** Ein gespeicherter Workspace-Tab aus den gemerkten Tabs (app-rahmen/95): seine Anordnung, wie sie heute aufgeht. */
  async function savedLayout(id: string) {
    const entry = find(id)
    return entry && { layout: entry.layout, resolve: (await resolve(entry.layout)).resolve }
  }

  const follow = followOnce(() => {
    const valid = nextLoad()
    ready.value = false
    const loaded = load(valid)
    const readUnnamed = memory.follow({ ready: loaded, saved: savedLayout, active: () => lastActive })
    hydrated = Promise.allSettled([loaded, readUnnamed]).then(() => {
      if (!valid()) return false
      ready.value = true
      return true
    })
    watch([() => view.arrangement, () => viewPanes.dividerMoving], () => {
      if (activeId.value !== null && !viewPanes.dividerMoving) void capture()
    })
    watch(
      () => viewTabs.tabs,
      (now, before) => captureHidden(now, before)
    )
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
