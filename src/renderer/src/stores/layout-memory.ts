import { defineStore } from 'pinia'
import * as v from 'valibot'
import { watch } from 'vue'
import { storedLayout, type StoredLayout } from '../../../shared/contract/stored-layout'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { resolveWith, storedHas, storedPaneCount, toStored } from '../frame/layout-memory'
import { reportError } from '../errors/report-error'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { isReadOnly } from './terminals'
import { useViewStore } from './view'

type SavedLayout = NonNullable<Exclude<Awaited<ReturnType<typeof api.app.layout>>, 'unavailable'>>
type LayoutRevision = { json: string; sequence: number }

/**
 * Merkt sich die Anordnung je Umgebung (app-rahmen/43): lädt sie beim Öffnen
 * der Umgebung als behaltene Anordnung (das Raster bleibt vorn) und meldet jede
 * Änderung dem Hauptprozess, der gedrosselt in `layouts.json` schreibt.
 * Nur ein vollständiger Stand wird automatisch gemerkt. Ein angezeigter
 * Ausschnitt ersetzt die Datei erst durch eine bewusste Änderung.
 */
export const useLayoutMemoryStore = defineStore('layoutMemory', () => {
  const view = useViewStore()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  /** Die Liste der Sessions, sobald sie da ist: Erst dann lässt sich entscheiden, was wegfällt. */
  function sessionList(signal: AbortSignal): Promise<Session[] | undefined> {
    if (signal.aborted || sessions.sessions) return Promise.resolve(sessions.sessions)
    return new Promise((resolve) => {
      const finish = (list?: Session[]): void => {
        stop()
        signal.removeEventListener('abort', abort)
        resolve(list)
      }
      const abort = (): void => finish()
      const stop = watch(
        () => sessions.sessions,
        (list) => {
          if (list) finish(list)
        }
      )
      signal.addEventListener('abort', abort, { once: true })
    })
  }

  function current(): StoredLayout | null {
    const arrangement = view.arrangement
    return arrangement ? (toStored(arrangement) ?? null) : null
  }

  /** Zeigt auch einen Ausschnitt. Nur bestätigte Referenzen erlauben späteres Speichern. */
  function offerSaved({ layout, missing, incomplete }: SavedLayout, list?: Session[], kept?: ReadonlySet<string>) {
    const normalising = view.arrangement === undefined
    view.offerRemembered(
      layout,
      resolveWith(list ?? [], isReadOnly, { missing: new Set(missing), ...(kept && { shells: kept }) })
    )
    if (incomplete || !list || !kept) return undefined
    const partial = normalising && view.arrangementPanes.length < storedPaneCount(layout)
    return { confirmed: layout, partial, normalising }
  }

  async function load(signal: AbortSignal) {
    const found = await api.app.layout()
    if (signal.aborted || found === 'unavailable' || found === undefined) return undefined
    if (found === null) return { confirmed: null, partial: false, normalising: false }
    const { layout } = found
    const [list, kept] = await Promise.all([
      storedHas(layout.root, 'session') ? sessionList(signal) : [],
      storedHas(layout.root, 'shell') ? shells.restore() : new Set<string>()
    ])
    if (signal.aborted) return undefined
    return offerSaved(found, list, kept)
  }

  /** Lädt die gemerkte Anordnung und merkt sich jede Änderung, solange das Fenster offen ist. */
  const follow = followOnce(() => {
    const scope = new AbortController()
    let confirmed: LayoutRevision | undefined
    let partialView: string | undefined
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

    async function save(ifStored?: StoredLayout): Promise<void> {
      if (scope.signal.aborted || confirmed === undefined || partialView !== undefined) return
      const stored = current()
      if (!isStorable(stored)) return
      const json = JSON.stringify(stored)
      if (json === (pending ?? confirmed).json) return
      const write = { json, sequence: ++sequence }
      pending = write
      await writeLayout(write, ifStored ? { layout: stored, ifStored } : stored)
    }

    const stopSaving = watch(
      () => view.arrangement,
      () => void save()
    )
    const stopFollowing = view.onNavigated(({ arrangementEdited }) => {
      if (partialView === undefined || !arrangementEdited || partialView === JSON.stringify(current())) return
      partialView = undefined
    })
    void load(scope.signal)
      .then((loaded) => {
        if (!loaded || scope.signal.aborted) return
        confirmed = { json: JSON.stringify(loaded.confirmed), sequence: 0 }
        if (loaded.partial) partialView = JSON.stringify(current())
        else void save(loaded.normalising ? (loaded.confirmed ?? undefined) : undefined)
      })
      .catch((error: unknown) => {
        if (!scope.signal.aborted) reportError('Anordnung laden', error)
      })
    return [() => scope.abort(), stopSaving, stopFollowing]
  })

  return { follow }
})
