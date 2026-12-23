import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { LinkTarget } from '../../../shared/interactions/links'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

/**
 * Die Verknüpfungen von Hand der Interaktionen dieser Umgebung mit Feature und Ticket (agent-driven-interactions/19,
 * Q44), neu gelesen bei `interaction-links.changed`. Die automatischen rechnet `board-links.ts` aus dem Board.
 */
export const useInteractionLinksStore = defineStore('interaction-links', () => {
  /** Je Interaktion ihre Ziele von Hand; ohne Eintrag keine. */
  const manual = shallowRef<Readonly<Record<string, readonly LinkTarget[]>>>({})
  /** Die Interaktion, deren Verknüpfung gerade geschrieben wird. */
  const saving = ref<string>()
  /** Die Interaktion, deren letzte Verknüpfung scheiterte; die nächste gelungene nimmt es zurück. */
  const failed = ref<string>()

  async function load(): Promise<void> {
    try {
      const list = await api.interactionLinks.list()
      manual.value = Object.fromEntries(list.map(({ interactionId, targets }) => [interactionId, targets]))
    } catch (error) {
      reportError('Verknüpfungen der Entscheidungen lesen', error)
    }
  }

  /** Folgt den Verknüpfungen der Umgebung, solange die Erweiterung läuft (`followers`). */
  const follow = followOnce(() => {
    const stop = api.events.on('interactions.links-changed', () => void load())
    void load()
    return [stop]
  })

  /** Verknüpft oder löst eine Interaktion mit einem Ziel; `true`, wenn es gespeichert ist. */
  async function set(interactionId: string, target: LinkTarget, linked: boolean): Promise<boolean> {
    if (saving.value) return false
    saving.value = interactionId
    try {
      const result = await api.interactionLinks.set({ interactionId, target, linked })
      if ('reason' in result) {
        failed.value = interactionId
        return false
      }
      failed.value = undefined
      manual.value = { ...manual.value, [interactionId]: result.targets }
      return true
    } catch (error) {
      failed.value = interactionId
      reportError('Entscheidung verknüpfen', error)
      return false
    } finally {
      saving.value = undefined
    }
  }

  return { manual, saving, failed, follow, set }
})
