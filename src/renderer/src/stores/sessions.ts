import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { sessionStatuses, type Session } from '../../../shared/session'

/** Kleiner steht weiter vorn. Ohne bekannten Status direkt vor den beendeten. */
function rasterRank({ status }: Session): number {
  return status ? sessionStatuses.indexOf(status) : sessionStatuses.indexOf('ended') - 0.5
}

/** Beendet: Sie läuft nirgends mehr und liegt im Button „Beendet“, nicht im Raster. */
function isEnded({ status, location }: Session): boolean {
  return status === 'ended' && location === 'nowhere'
}

/** Die Sessions der Umgebung dieses Fensters. */
export const useSessionsStore = defineStore('sessions', () => {
  /** `undefined`, solange noch keine Liste da ist. */
  const sessions = shallowRef<Session[]>()
  const failure = ref('')
  /**
   * Die Sessions für das Raster, nach Status. Die Liste kommt nach Startzeit,
   * und diese Folge bleibt innerhalb eines Status erhalten. Archivierte und
   * beendete stehen nicht darin.
   */
  const inRaster = computed(() =>
    sessions.value
      ?.filter((session) => !session.archived && !isEnded(session))
      .sort((a, b) => rasterRank(a) - rasterRank(b))
  )
  /** Beendete, die nicht archiviert sind. */
  const ended = computed(() => sessions.value?.filter((s) => !s.archived && isEnded(s)))
  const archived = computed(() => sessions.value?.filter(({ archived }) => archived))
  let following = false

  /** Lädt die Liste und hält sie aktuell, solange das Fenster offen ist. */
  async function follow(): Promise<void> {
    if (following) return
    following = true
    // Erst anmelden, dann fragen: So geht keine Änderung verloren.
    let reported = false
    window.minimap.sessions.onChanged((list) => {
      reported = true
      sessions.value = list
      failure.value = ''
    })
    try {
      const list = await window.minimap.sessions.list()
      // Eine inzwischen gemeldete Liste ist neuer.
      if (!reported) sessions.value = list
    } catch (error) {
      if (!reported) failure.value = String(error)
    }
  }

  return { sessions, inRaster, ended, archived, failure, follow }
})
