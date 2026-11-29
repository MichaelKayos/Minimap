import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Session } from '../../../shared/session'

/** Die Sessions der Umgebung dieses Fensters. */
export const useSessionsStore = defineStore('sessions', () => {
  /** `undefined`, solange noch keine Liste da ist. */
  const sessions = shallowRef<Session[]>()
  const failure = ref('')
  /** Die Sessions für das Raster. */
  const inRaster = computed(() => sessions.value?.filter(({ archived }) => !archived))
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
