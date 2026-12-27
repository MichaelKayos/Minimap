import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { StyleFrame } from '../../../shared/interactions/quick/style'
import { carriedMemory } from '../interactions/style-rounds'
import { emptyMemory, type StyleMemory } from '../interactions/style-view'

/**
 * Was die Stilauswahl (agent-driven-interactions/47) nur in der Oberfläche merkt: den eigenen Entwurf je Richtung,
 * den gemerkten Stand zum Vergleich und die bisherigen Stände (Ticket 48), je Frage und Fassung. Das übersteht einen
 * Wechsel der Ansicht (Übersicht, Karte im Chat), nicht aber einen Neustart; den gewählten Entwurf selbst hält der
 * Hauptprozess. Eine neue Fassung (Vorschlag des Agenten, Wiederherstellung aus dem Verlauf) übernimmt das Gemerkte
 * der jüngsten früheren Fassung, soweit ihre Richtungen noch da sind.
 */
export const useStyleMemoryStore = defineStore('style-memory', () => {
  const memories = shallowRef<Record<string, StyleMemory>>({})

  const keyOf = (interactionId: string, version: number) => `${interactionId}:${version}`

  /** Das Gemerkte der jüngsten früheren Fassung derselben Frage. */
  function earlierOf(interactionId: string, version: number): StyleMemory | undefined {
    for (let earlier = version - 1; earlier > 0; earlier--) {
      const memory = memories.value[keyOf(interactionId, earlier)]
      if (memory) return memory
    }
    return undefined
  }

  const memoryOf = (interactionId: string, version: number, frame?: StyleFrame): StyleMemory => {
    const own = memories.value[keyOf(interactionId, version)]
    if (own) return own
    const earlier = frame && earlierOf(interactionId, version)
    return earlier && frame ? carriedMemory(frame, earlier) : emptyMemory()
  }

  function keep(interactionId: string, version: number, memory: StyleMemory): void {
    memories.value = { ...memories.value, [keyOf(interactionId, version)]: memory }
  }

  return { memories, memoryOf, keep }
})
