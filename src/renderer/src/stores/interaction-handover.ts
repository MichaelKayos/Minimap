import { defineStore } from 'pinia'
import { api } from '../app/api'

type ConfirmInput = Parameters<typeof api.interactionHandover.confirm>[0]

/**
 * Die Übergabe einer Frage an einen Agenten der Inbox (agent-driven-interactions/21, Q29): der eine schreibende
 * Schritt, nach Bestätigung im Dialog. Empfänger und Vorschau liest der Dialog selbst (`reads: true`); die Frage liest
 * ihren neuen Stand über `interactions.changed`.
 */
export const useInteractionHandoverStore = defineStore('interaction-handover', () => {
  const confirm = (input: ConfirmInput) => api.interactionHandover.confirm(input)
  return { confirm }
})
