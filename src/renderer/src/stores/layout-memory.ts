import { defineStore } from 'pinia'
import * as v from 'valibot'
import { shallowRef, watch } from 'vue'
import { storedLayout, type StoredLayout } from '../../../shared/contract/stored-layout'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { resolveWith, storedHas, storedPaneCount, toStored } from '../frame/layout-memory'
import { useWorkspaceSessionList } from '../composables/use-workspace-restore'
import type { Layout } from '../frame/layout'
import { reportError } from '../errors/report-error'
import { useShellsStore } from './shells'
import { isReadOnly } from './terminals'
import { useViewStore } from './view'

type SavedLayout = NonNullable<Exclude<Awaited<ReturnType<typeof api.app.layout>>, 'unavailable'>>
type LayoutRevision = { stored: StoredLayout | null; json: string; sequence: number }
interface LayoutOwner {
  ready: Promise<unknown>
  isUnnamed(): boolean
}

/**
 * Merkt sich die Anordnung je Umgebung (app-rahmen/43): lädt sie beim Öffnen
 * der Umgebung als behaltene Anordnung (das Raster bleibt vorn) und meldet jede
 * Änderung dem Hauptprozess, der gedrosselt in `layouts.json` schreibt.
 * Nur ein vollständiger Stand wird automatisch gemerkt. Ein angezeigter
 * Ausschnitt ersetzt die Datei erst durch eine bewusste Änderung.
 */
export const useLayoutMemoryStore = defineStore('layoutMemory', () => {
  const view = useViewStore()
  const sessionList = useWorkspaceSessionList()
  const shells = useShellsStore()
  const remembered = shallowRef<StoredLayout | null>(null)
  let owner: LayoutOwner | undefined
  let restored = Promise.resolve()
  let capture = (_arrangement: Layout | undefined): void => {}
  let partialView: string | undefined

  function current(arrangement = view.arrangement): StoredLayout | null {
    return arrangement ? (toStored(arrangement) ?? null) : null
  }

  function preserveProjection(arrangement: Layout | undefined): void {
    partialView = JSON.stringify(arrangement ? (toStored(arrangement) ?? null) : null)
  }

  /** Zeigt auch einen Ausschnitt. Nur bestätigte Referenzen erlauben späteres Speichern. */
  function offerSaved({ layout, missing, incomplete }: SavedLayout, list?: Session[], kept?: ReadonlySet<string>) {
    const normalising = view.arrangement === undefined
    view.offerRemembered(
      layout,
      resolveWith(list ?? [], isReadOnly, { missing: new Set(missing), ...(kept && { shells: kept }) }),
      owner !== undefined && list === undefined
    )
    if (incomplete || !list || !kept) return undefined
    const partial = normalising && view.arrangementPanes.length < storedPaneCount(layout)
    return { confirmed: layout, partial, normalising }
  }

  async function load(signal: AbortSignal) {
    const found = await api.app.layout()
    await owner?.ready
    if (signal.aborted || found === 'unavailable' || found === undefined) return undefined
    if (found === null) return { confirmed: null, partial: false, normalising: false }
    const { layout } = found
    remembered.value = layout
    if (owner && !owner.isUnnamed()) {
      return found.incomplete ? undefined : { confirmed: layout, partial: false, normalising: false }
    }
    const [list, kept] = await Promise.all([
      sessionList(storedHas(layout.root, 'session'), signal),
      storedHas(layout.root, 'shell') ? shells.restore() : new Set<string>()
    ])
    if (signal.aborted) return undefined
    if (owner && !owner.isUnnamed()) {
      return found.incomplete || !list || !kept ? undefined : { confirmed: layout, partial: false, normalising: false }
    }
    return offerSaved(found, list, kept)
  }

  /** Lädt die gemerkte Anordnung und merkt sich jede Änderung, solange das Fenster offen ist. */
  const start = followOnce(() => {
    const scope = new AbortController()
    let confirmed: LayoutRevision | undefined
    partialView = undefined
    remembered.value = null
    let pending: LayoutRevision | undefined
    let sequence = 0
    let tooLargeReported = false

    function isStorable(stored: StoredLayout | null): boolean {
      if (!stored || v.is(storedLayout, stored)) return true
      if (!tooLargeReported) reportError('Anordnung merken', new Error('Die Anordnung ist zu groß zum Merken.'))
      tooLargeReported = true
      return false
    }

    /** Eine jüngere, noch ausstehende Anfrage kann scheitern. Maßgeblich ist, was schon gespeichert ist. */
    function acknowledge(write: LayoutRevision): void {
      if (!scope.signal.aborted && confirmed && write.sequence > confirmed.sequence) {
        confirmed = write
        remembered.value = write.stored
      }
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

    async function save(stored: StoredLayout | null, ifStored?: StoredLayout): Promise<void> {
      if (scope.signal.aborted || confirmed === undefined || partialView !== undefined) return
      if (!isStorable(stored)) return
      const json = JSON.stringify(stored)
      if (json === (pending ?? confirmed).json) return
      const write = { stored, json, sequence: ++sequence }
      pending = write
      await writeLayout(write, ifStored ? { layout: stored, ifStored } : stored)
    }

    capture = (arrangement) => {
      if ((!owner || owner.isUnnamed()) && !view.dividerMoving) {
        void save(arrangement ? current(arrangement) : null)
      }
    }
    const stopSaving = watch([() => view.arrangement, () => view.dividerMoving], () => capture(view.arrangement))
    const stopFollowing = view.onNavigated(({ arrangementEdited }) => {
      if (partialView === undefined || !arrangementEdited || partialView === JSON.stringify(current())) return
      partialView = undefined
    })
    restored = load(scope.signal)
      .then((loaded) => {
        if (!loaded || scope.signal.aborted) return
        confirmed = { stored: loaded.confirmed, json: JSON.stringify(loaded.confirmed), sequence: 0 }
        remembered.value = loaded.confirmed
        if (loaded.partial) partialView = JSON.stringify(current())
        else if (!owner || owner.isUnnamed()) {
          void save(current(), loaded.normalising ? (loaded.confirmed ?? undefined) : undefined)
        }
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

  return { remembered, capture: (arrangement: Layout | undefined) => capture(arrangement), follow, preserveProjection }
})
