import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Session } from '../../../shared/session'
import { rasterRank } from '../raster-tiles'
import { readableError, type ReadableError } from '../readable-error'
import { api } from '../app/api'

/** Beendet: Sie läuft nirgends mehr und liegt im Button „Beendet“, nicht im Raster. */
function isEnded({ status, location }: Session): boolean {
  return status === 'ended' && location === 'nowhere'
}

/** Die Sessions der Umgebung dieses Fensters. */
export const useSessionsStore = defineStore('sessions', () => {
  /** `undefined`, solange noch keine Liste da ist. */
  const sessions = shallowRef<Session[]>()
  const failure = ref<ReadableError>()
  /**
   * Die Sessions für das Raster, nach Status. Die Liste kommt nach Startzeit,
   * und diese Folge bleibt innerhalb eines Status erhalten. Archivierte und
   * beendete stehen nicht darin.
   */
  const inRaster = computed(() =>
    sessions.value
      ?.filter((session) => !session.archived && !isEnded(session))
      .sort((a, b) => rasterRank(a.status) - rasterRank(b.status))
  )
  /** Beendete, die nicht archiviert sind. */
  /** Die neueste zuerst (U13). */
  const newestFirst = <T extends { lastActivity: number }>(list: T[]): T[] =>
    list.toSorted((a, b) => b.lastActivity - a.lastActivity)
  const ended = computed(() => sessions.value && newestFirst(sessions.value.filter((s) => !s.archived && isEnded(s))))
  const archived = computed(() => sessions.value && newestFirst(sessions.value.filter(({ archived }) => archived)))
  let following = false

  /** Lädt die Liste und hält sie aktuell, solange das Fenster offen ist. */
  async function follow(): Promise<void> {
    if (following) return
    following = true
    // Erst anmelden, dann fragen: So geht keine Änderung verloren.
    let reported = false
    api.sessions.onChanged((list) => {
      reported = true
      sessions.value = list
      failure.value = undefined
    })
    try {
      const list = await api.sessions.list()
      // Eine inzwischen gemeldete Liste ist neuer.
      if (!reported) sessions.value = list
    } catch (error) {
      if (!reported) failure.value = readableError(error)
    }
  }

  /** Archiviert eine Session; Fehler und Hinweis behandelt der Aufrufer. */
  function archive(sessionId: string): ReturnType<typeof api.sessions.archive> {
    return api.sessions.archive(sessionId)
  }

  /** Benennt eine Session um; Fehler und Hinweis behandelt der Aufrufer. */
  function rename(request: Parameters<typeof api.sessions.rename>[0]): ReturnType<typeof api.sessions.rename> {
    return api.sessions.rename(request)
  }

  return { sessions, inRaster, ended, archived, failure, follow, archive, rename }
})
