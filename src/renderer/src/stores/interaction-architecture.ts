import { defineStore } from 'pinia'
import { api } from '../app/api'

type OrderInput = Parameters<typeof api.interactionArchitecture.order>[0]

/**
 * Der Auftrag aus der Architekturprüfung (agent-driven-interactions/52): der eine schreibende Schritt, nach
 * Bestätigung der Vorschau. Prüfung und Vorschau liest der Baustein selbst (`reads: true`).
 */
export const useInteractionArchitectureStore = defineStore('interaction-architecture', () => {
  const order = (input: OrderInput) => api.interactionArchitecture.order(input)
  return { order }
})
