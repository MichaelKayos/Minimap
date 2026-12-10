import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Session } from '../../../shared/session'
import { followValue } from '../../../shared/contract/follow-value'
import { rasterRank } from '../sessions/raster-tiles'
import { readableError, type ReadableError } from '../errors/readable-error'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import type { SessionId } from '../../../shared/brands'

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

  /** Lädt die Liste und hält sie aktuell, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    followValue(
      api.sessions.onChanged,
      api.sessions.list,
      (list) => {
        sessions.value = list.sessions
        failure.value = undefined
      },
      // Ein älterer Stand, der nach einem neueren ankommt, ändert nichts (technik/149).
      { revision: (list) => list.revision, onError: (error) => (failure.value = readableError(error)) }
    )
  ])

  /** Archiviert eine Session; Fehler und Hinweis behandelt der Aufrufer. */
  function archive(sessionId: SessionId): ReturnType<typeof api.sessions.archive> {
    return api.sessions.archive(sessionId)
  }

  /** Benennt eine Session um; Fehler und Hinweis behandelt der Aufrufer. */
  function rename(request: Parameters<typeof api.sessions.rename>[0]): ReturnType<typeof api.sessions.rename> {
    return api.sessions.rename(request)
  }

  return { sessions, inRaster, ended, archived, failure, follow, archive, rename }
})
