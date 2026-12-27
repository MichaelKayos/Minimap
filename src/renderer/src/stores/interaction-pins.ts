import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { PinKind } from '../../../shared/interactions/pins'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

/**
 * Angeheftete Favoriten und gespeicherte Werkzeuge dieser Umgebung (agent-driven-interactions/23; Q59, Q69), neu
 * gelesen bei `interaction-pins.changed`. Die Liste „Entscheidungen“ zeigt sie oben, ohne einen Gast zu starten.
 */
export const useInteractionPinsStore = defineStore('interaction-pins', () => {
  /** Je angehefteter Interaktion ihre Art; ohne Eintrag nicht angeheftet. */
  const kinds = shallowRef<Readonly<Record<string, PinKind>>>({})
  /** Die Interaktion, deren Anheften gerade geschrieben wird. */
  const saving = ref<string>()
  /** Die Interaktion, deren letztes Anheften scheiterte; das nächste gelungene nimmt es zurück. */
  const failed = ref<string>()

  const pinned = computed(() => new Set(Object.keys(kinds.value)))

  async function load(): Promise<void> {
    try {
      const list = await api.interactionPins.list()
      kinds.value = Object.fromEntries(list.map(({ interactionId, kind }) => [interactionId, kind]))
    } catch (error) {
      reportError('Angeheftete Entscheidungen lesen', error)
    }
  }

  /** Folgt den angehefteten der Umgebung, solange die Erweiterung läuft (`followers`). */
  const follow = followOnce(() => {
    const stop = api.events.on('interactions.pins-changed', () => void load())
    void load()
    return [stop]
  })

  /** Heftet als Favorit oder Werkzeug an oder löst (`undefined`); `true`, wenn es gespeichert ist. */
  async function set(interactionId: string, kind: PinKind | undefined): Promise<boolean> {
    if (saving.value) return false
    saving.value = interactionId
    try {
      const result = await api.interactionPins.set({ interactionId, ...(kind && { kind }) })
      if ('reason' in result) {
        failed.value = interactionId
        return false
      }
      failed.value = undefined
      const { [interactionId]: _old, ...rest } = kinds.value
      kinds.value = result.kind ? { ...rest, [interactionId]: result.kind } : rest
      return true
    } catch (error) {
      failed.value = interactionId
      reportError('Entscheidung anheften', error)
      return false
    } finally {
      saving.value = undefined
    }
  }

  return { kinds, pinned, saving, failed, follow, set }
})
