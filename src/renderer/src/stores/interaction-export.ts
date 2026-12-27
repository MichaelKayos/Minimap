import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import { api } from '../app/api'

type ExportInput = Parameters<typeof api.interactionExport.export>[0]

/**
 * Der Export einer Interaktion (agent-driven-interactions/24): der eine schreibende Schritt, nach Wahl von Version,
 * Format und Auswahl. Die Vorschau liest der Dialog selbst (`reads: true`). Dazu die Sicht, die der Baustein
 * `architecture` gerade zeigt (I14, Ticket 52): Bericht und SVG nehmen sie statt der Ausgangssicht.
 */
export const useInteractionExportStore = defineStore('interaction-export', () => {
  const run = (input: ExportInput) => api.interactionExport.export(input)
  /** Je Interaktion die gezeigte C4-Sicht der gezeigten Fassung; ohne Eintrag die Ausgangssicht. */
  const views = shallowReactive(new Map<string, string>())
  function showView(interactionId: string, viewId: string | undefined): void {
    if (viewId === undefined) views.delete(interactionId)
    else views.set(interactionId, viewId)
  }
  return { run, views, showView }
})
