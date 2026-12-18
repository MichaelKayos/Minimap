/**
 * Renderer-Teil der Interaktionsseiten (agent-driven-interactions/04, als Erweiterung wie die Inbox): die Seite
 * „Entscheidungen“ (erst beim Öffnen geladen), der Store der Custom-Fragen, der dem Hauptprozess folgt, und der
 * Knopf „Entscheidungen“ über dem Raster. Geht die Erweiterung aus, schließt die offene Seite zum Raster, der Store
 * meldet sich ab und der Knopf ist weg.
 */
import { interactionsPlugin } from '../../../../shared/plugins/interactions'
import DecisionsButton from '../../components/interactions/DecisionsButton.vue'
import { useInteractionsStore } from '../../stores/interactions'
import { defineRendererPlugin } from '../define'

export const interactionsRenderer = defineRendererPlugin(interactionsPlugin, {
  pages: { decisions: { load: () => import('../../components/interactions/DecisionsView.vue') } },
  commands: {},
  // Die Custom-Fragen der Umgebung für die Übersicht und „Entscheidungen“.
  followers: () => [useInteractionsStore()],
  overviewButtons: [DecisionsButton]
})
