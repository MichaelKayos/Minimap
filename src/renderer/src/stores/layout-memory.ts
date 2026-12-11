import { defineStore } from 'pinia'
import * as v from 'valibot'
import { shallowRef, watch } from 'vue'
import { storedLayout, type StoredLayout } from '../../../shared/contract/stored-layout'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { resolveWith, toStored } from '../frame/layout-memory'
import type { Layout } from '../frame/layout'
import { reportError } from '../errors/report-error'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { isReadOnly } from './terminals'
import { useViewStore } from './view'

interface LayoutOwner {
  ready: Promise<unknown>
  isUnnamed(): boolean
}

/**
 * Merkt sich die Anordnung je Umgebung (app-rahmen/43): lädt sie beim Öffnen
 * der Umgebung als behaltene Anordnung (das Raster bleibt vorn) und meldet jede
 * Änderung dem Hauptprozess, der gedrosselt in `layouts.json` schreibt.
 * Geschrieben wird erst, wenn das Laden fertig ist: Sonst löschte die noch
 * leere Anordnung die gemerkte.
 */
export const useLayoutMemoryStore = defineStore('layoutMemory', () => {
  const view = useViewStore()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const remembered = shallowRef<StoredLayout | null>(null)
  let loaded = false
  let canWrite = false
  /** Was zuletzt an den Hauptprozess ging oder in der Datei steht, als JSON: Gleiches geht nicht noch einmal. */
  let sent = JSON.stringify(null)

  /** Die Liste der Sessions, sobald sie da ist: Erst dann lässt sich entscheiden, was wegfällt. */
  function sessionList(): Promise<Session[]> {
    return new Promise((resolve) => {
      const stop = watch(
        () => sessions.sessions,
        (list) => {
          if (!list) return
          queueMicrotask(() => stop())
          resolve(list)
        },
        { immediate: true }
      )
    })
  }

  /** Ob schon gemeldet ist, dass die Anordnung nicht in die Datei passt: einmal je Fenster. */
  let tooLargeReported = false

  function capture(arrangement: Layout | undefined): void {
    if (!canWrite || (!loaded && !arrangement)) return
    const stored = arrangement ? (toStored(arrangement) ?? null) : null
    // Mehr, als die Datei annimmt (`MAX_STORED_PANES`): Der Hauptprozess wiese es ab. Die gemerkte bleibt.
    if (stored && !v.is(storedLayout, stored)) {
      if (!tooLargeReported) reportError('Anordnung merken', new Error('Die Anordnung ist zu groß zum Merken.'))
      tooLargeReported = true
      return
    }
    const json = JSON.stringify(stored)
    if (json === sent) return
    sent = json
    remembered.value = stored
    api.app.setLayout(stored)
  }

  async function readRemembered(): ReturnType<typeof api.app.layout> {
    const found = await api.app.layout()
    remembered.value = found?.layout ?? null
    sent = JSON.stringify(remembered.value)
    canWrite = true
    return found
  }

  async function load(owner: LayoutOwner | undefined, read: ReturnType<typeof api.app.layout>): Promise<void> {
    const found = await read
    await owner?.ready
    if (!found) return
    if (owner && !owner.isUnnamed()) return
    const list = await sessionList()
    // Felder mit Shells kommen nach dem Neuladen zurück, wenn das Fenster die Shell noch hat (terminal/48).
    const kept = await shells.restore()
    if (owner && !owner.isUnnamed()) return
    view.offerRemembered(found.layout, resolveWith(list, isReadOnly, { missing: new Set(found.missing), shells: kept }))
  }

  /** Lädt die gemerkte Anordnung und merkt sich jede Änderung, solange das Fenster offen ist. */
  let owner: LayoutOwner | undefined
  let readReady = Promise.resolve()
  const start = followOnce(() => {
    loaded = false
    canWrite = false
    const save = (): void => {
      if (!owner || owner.isUnnamed()) capture(view.arrangement)
    }
    // Im Scope des Besitzers: Mit ihm endet das Merken.
    watch(() => view.arrangement, save)
    const read = readRemembered()
    readReady = read.then(
      () => undefined,
      () => undefined
    )
    void load(owner, read)
      .catch((error: unknown) => reportError('Anordnung laden', error))
      .finally(() => {
        loaded = true
        save()
      })
    return []
  })

  function follow(selected?: LayoutOwner): Promise<void> {
    owner = selected
    start()
    return readReady
  }

  return { remembered, capture, follow }
})
