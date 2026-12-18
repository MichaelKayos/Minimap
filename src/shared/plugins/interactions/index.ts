/**
 * Die Interaktionsseiten als Kern-Erweiterung (agent-driven-interactions, wie die Inbox in erweiterungen/08): der
 * Bereich `interactions` des Vertrags mit seinen alten Kanälen, ihr Katalog und die Seite `decisions`
 * („Entscheidungen“). Abgeschaltet bekommt kein Lauf den MCP-Server `minimap-interactions`, es gibt weder Seite
 * noch Knopf über dem Raster noch Gäste; gespeicherte Fragen bleiben unberührt in den App-Daten. Haupt- und
 * Renderer-Teil stehen in `src/main/ipc/plugins/interactions/` und `src/renderer/src/plugins/interactions/`; ihre
 * übrigen Dateien bleiben, wo sie waren.
 */
import { interactions } from '../../contract/interactions'
import { interactions as de } from '../../i18n/de/interactions'
import { interactions as en } from '../../i18n/en/interactions'
import { definePlugin } from '../define'

export const interactionsPlugin = definePlugin({
  id: 'interactions',
  title: (m) => m.interactions.heading,
  contract: { interactions },
  messages: { de: { interactions: de }, en: { interactions: en } },
  settings: {},
  menuCommands: {},
  // Die native View der Gäste will wissen, ob die Seite verdeckt ist.
  pages: { decisions: { hidden: true } }
})
