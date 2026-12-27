import { defineStore } from 'pinia'
import * as v from 'valibot'
import { watch } from 'vue'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import { storedTabs, type StoredWindowTab, type StoredTabs } from '../../../shared/contract/stored-tabs'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { resolveWith, storedHas, type Resolve } from '../frame/layout-memory'
import { isFreshWindow, toStoredTabs, type RememberedFacts } from '../frame/tab-memory'
import { useWorkspaceSessionList } from '../composables/use-workspace-restore'
import { reportError } from '../errors/report-error'
import { useShellsStore } from './shells'
import { isReadOnly } from './terminals'
import { useViewStore } from './view'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'

type SavedTabs = NonNullable<Exclude<Awaited<ReturnType<typeof api.app.layout>>, 'unavailable'>>
type LayoutRevision = { stored: StoredTabs | null; json: string; sequence: number }
/** Die Bibliothek der Workspaces: Ein gespeicherter Workspace-Tab holt seine Anordnung bei ihr (app-rahmen/93). */
interface LayoutOwner {
  ready: Promise<unknown>
  /** Die Anordnung des gespeicherten Workspace und wie ihre Inhalte heute aufgehen. */
  saved(id: string): Promise<{ layout: StoredLayout; resolve: Resolve } | undefined>
  /** Der zuletzt aktive gespeicherte Workspace: Mit einem alten Eintrag oder ohne Eintrag kommt sein Tab dazu. */
  active(): string | null
}

/** Die Anordnungen, die die Tabs selbst merken; ein gespeicherter Workspace-Tab die, die er zuletzt zeigte. */
const ownLayouts = (stored: StoredTabs): StoredLayout[] =>
  stored.tabs.flatMap((tab) =>
    tab.kind === 'workspace' || tab.kind === 'saved'
      ? (tab.layout ?? [])
      : tab.view.kind === 'layout'
        ? [tab.view.layout]
        : []
  )

/** Ein neues Fenster: das Raster im losen Tab. */
const fresh: StoredTabs = {
  version: 2,
  tabs: [{ kind: 'loose', view: { kind: 'page', page: { kind: 'grid' } } }],
  front: 0
}

/**
 * Bis Fassung 1 merkte die Bibliothek den aktiven gespeicherten Workspace getrennt: Mit einem alten Eintrag kommt
 * sein Tab hinter die anderen, als zuletzt benutzter Workspace-Tab (app-rahmen/93 ließ die unbenannte Anordnung daneben
 * noch nicht zu).
 */
function withActive(found: SavedTabs, active: string | null): StoredTabs {
  if (active === null || !found.legacy) return found.tabs
  const tab: StoredWindowTab = { kind: 'saved', workspace: active }
  // Er war der aktive Workspace: Der Bereich Workspace bringt seinen Tab nach vorn.
  return { ...found.tabs, tabs: [...found.tabs.tabs, tab], workspace: found.tabs.tabs.length }
}

/**
 * Merkt sich die Tabs je Umgebung (app-rahmen/95, früher die eine Anordnung, app-rahmen/43): stellt sie beim Öffnen
 * der Umgebung wieder her, ohne etwas zu starten, und meldet jede Änderung dem Hauptprozess, der gedrosselt in
 * `layouts.json` schreibt. Nur ein vollständiger Stand wird automatisch gemerkt: Fiel beim Laden etwas weg, ersetzt
 * der angezeigte Ausschnitt die Datei erst durch eine bewusste Änderung der Anordnung oder der Tabs.
 */
export const useLayoutMemoryStore = defineStore('layoutMemory', () => {
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()
  const sessionList = useWorkspaceSessionList()
  const shells = useShellsStore()
  let owner: LayoutOwner | undefined
  let restored = Promise.resolve()
  let partialView: string | undefined

  const current = (): StoredTabs | null => toStoredTabs(viewTabs.tabs)

  /** Was vor dem Wiederherstellen geklärt sein muss: die Sessions, die Shells des Fensters, die gespeicherten Workspaces. */
  function references(remembered: StoredTabs, signal: AbortSignal) {
    const layouts = ownLayouts(remembered)
    const has = (kind: 'session' | 'shell') => layouts.some(({ root }) => storedHas(root, kind))
    const savedIds = remembered.tabs.flatMap((tab) => (tab.kind === 'saved' ? [tab.workspace] : []))
    return Promise.all([
      sessionList(has('session'), signal),
      has('shell') ? shells.restore() : new Set<string>(),
      Promise.all(savedIds.map(async (id) => [id, await owner?.saved(id)] as const))
    ])
  }

  /** Bietet die Tabs an; nur bestätigte Referenzen erlauben späteres Speichern. */
  async function offerSaved(found: SavedTabs, active: string | null, signal: AbortSignal) {
    const remembered = withActive(found, active)
    const [list, kept, saved] = await references(remembered, signal)
    if (signal.aborted) return undefined
    const facts: RememberedFacts = {
      resolve: resolveWith(list ?? [], isReadOnly, { missing: new Set(found.missing), ...(kept && { shells: kept }) }),
      saved: (id) => saved.find(([one]) => one === id)?.[1],
      keepUnresolved: list === undefined
    }
    const normalising = isFreshWindow(viewTabs.tabs)
    const dropped = view.offerRemembered(remembered, facts)
    if (found.incomplete || !list || !kept) return undefined
    return { confirmed: found.tabs, partial: normalising && dropped, normalising }
  }

  async function load(signal: AbortSignal) {
    const found = await api.app.layout()
    await owner?.ready
    if (signal.aborted || found === 'unavailable' || found === undefined) return undefined
    const active = owner?.active() ?? null
    // Ohne Eintrag kommt höchstens der aktive gespeicherte Workspace; auf der Platte steht dann nichts.
    const entry = found ?? (active === null ? null : { tabs: fresh, legacy: true as const, missing: [] })
    if (entry === null) return { confirmed: null, partial: false, normalising: false }
    const offered = await offerSaved(entry, active, signal)
    return offered && found === null ? { ...offered, confirmed: null } : offered
  }

  /** Lädt die gemerkten Tabs und merkt sich jede Änderung, solange das Fenster offen ist. */
  const start = followOnce(() => {
    const scope = new AbortController()
    let confirmed: LayoutRevision | undefined
    partialView = undefined
    let pending: LayoutRevision | undefined
    let sequence = 0
    let tooLargeReported = false

    function isStorable(stored: StoredTabs | null): boolean {
      if (!stored || v.is(storedTabs, stored)) return true
      if (!tooLargeReported) reportError('Anordnung merken', new Error('Die Tabs sind zu groß zum Merken.'))
      tooLargeReported = true
      return false
    }

    /** Eine jüngere, noch ausstehende Anfrage kann scheitern. Maßgeblich ist, was schon gespeichert ist. */
    function acknowledge(write: LayoutRevision): void {
      if (!scope.signal.aborted && confirmed && write.sequence > confirmed.sequence) confirmed = write
    }

    async function writeLayout(write: LayoutRevision, input: Parameters<typeof api.app.setLayout>[0]): Promise<void> {
      try {
        if ((await api.app.setLayout(input)) === 'stored') acknowledge(write)
      } catch (error) {
        if (!scope.signal.aborted && pending === write) reportError('Anordnung merken', error)
      } finally {
        if (pending === write) pending = undefined
      }
    }

    async function save(stored: StoredTabs | null, ifStored?: StoredTabs): Promise<void> {
      if (scope.signal.aborted || confirmed === undefined || partialView !== undefined) return
      if (!isStorable(stored)) return
      const json = JSON.stringify(stored)
      if (json === (pending ?? confirmed).json) return
      const write = { stored, json, sequence: ++sequence }
      pending = write
      await writeLayout(write, ifStored ? { layout: stored, ifStored } : stored)
    }

    const stopSaving = watch([() => viewTabs.tabs, () => viewPanes.dividerMoving], () => {
      if (!viewPanes.dividerMoving) void save(current())
    })
    const stopFollowing = view.onNavigated(({ arrangementEdited, tabs }) => {
      const tabsEdited = tabs.before.list.map(({ id }) => id).join() !== tabs.after.list.map(({ id }) => id).join()
      if (partialView === undefined || !(arrangementEdited || tabsEdited)) return
      if (partialView !== JSON.stringify(current())) partialView = undefined
    })
    restored = load(scope.signal)
      .then((loaded) => {
        if (!loaded || scope.signal.aborted) return
        confirmed = { stored: loaded.confirmed, json: JSON.stringify(loaded.confirmed), sequence: 0 }
        if (loaded.partial) partialView = JSON.stringify(current())
        else void save(current(), loaded.normalising ? (loaded.confirmed ?? undefined) : undefined)
      })
      .catch((error: unknown) => {
        if (!scope.signal.aborted) reportError('Anordnung laden', error)
      })
    return [() => scope.abort(), stopSaving, stopFollowing]
  })

  function follow(selected?: LayoutOwner): Promise<void> {
    owner = selected
    start()
    return restored
  }

  return { follow }
})
