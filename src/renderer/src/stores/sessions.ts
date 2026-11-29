import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { sessionStatuses, type Session } from '../../../shared/session'

/** Kleiner steht weiter vorn. Ohne bekannten Status direkt vor den beendeten. */
function rasterRank({ status }: Session): number {
  return status ? sessionStatuses.indexOf(status) : sessionStatuses.indexOf('ended') - 0.5
}

/** Die Sessions der Umgebung dieses Fensters. */
export const useSessionsStore = defineStore('sessions', () => {
  /** `undefined`, solange noch keine Liste da ist. */
  const sessions = shallowRef<Session[]>()
  const failure = ref('')
  /**
   * Die Sessions für das Raster, nach Status. Die Liste kommt nach Startzeit,
   * und diese Folge bleibt innerhalb eines Status erhalten.
   */
  const inRaster = computed(() =>
    sessions.value
      ?.filter(({ archived }) => !archived)
      .sort((a, b) => rasterRank(a) - rasterRank(b))
  )
  const archived = computed(() => sessions.value?.filter(({ archived }) => archived))
  let following = false

  /** Lädt die Liste und hält sie aktuell, solange das Fenster offen ist. */
  async function follow(): Promise<void> {
    if (following) return
    following = true
    // Erst anmelden, dann fragen: So geht keine Änderung verloren.
    let reported = false
    window.minimap.onSessionsChanged((list) => {
      reported = true
      sessions.value = list
      failure.value = ''
    })
    try {
      const list = await window.minimap.sessions()
      // Eine inzwischen gemeldete Liste ist neuer.
      if (!reported) sessions.value = list
    } catch (error) {
      if (!reported) failure.value = String(error)
    }
  }

  return { sessions, inRaster, archived, failure, follow }
})
