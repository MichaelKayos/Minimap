/**
 * Haupt-Teil der Beispiel-Erweiterung: zählt mit, wie oft ein Ticket die Spalte wechselt, und merkt es sich in den
 * eigenen Daten (`saveData`, kein localStorage). Das Abo endet mit der Erweiterung (`own`).
 */
import { defineExtension } from '@minimap/extension-api'

export default defineExtension({
  async activate({ api, own }) {
    const loaded = await api.data.loadData()
    let moves = 'data' in loaded && typeof loaded.data['moves'] === 'number' ? loaded.data['moves'] : 0
    own(
      api.events.on('ticket.moved', () => {
        moves += 1
        void api.data.saveData({ moves })
      })
    )
  }
})
