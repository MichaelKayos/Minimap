/**
 * Die Assistenten des Studios als Kern-Erweiterung (erweiterungen/31): Interviews, Personas, Ideen und Recherche-Pool,
 * standardmäßig an und abschaltbar. Sie nutzen das Design-Studio (`uses`): Ist es aus, stehen sie als „braucht
 * Design-Studio“ und starten nicht. Ihre Reiter tragen sie dem Studio über `design-studio.tabs` bei.
 *
 * Die Namen bleiben (Entscheidung 4, `docs/breaking-changes.md`): die Bereiche `interviews.*`, `ideation.*`,
 * `personas.*` und `research-pool.*`, der Katalog `studioAssistants` und die Formate unter `.minimap/studio/`. Der
 * Workflow-Assistent bleibt Kern (Entscheidung 2).
 */
import { studioAssistants as de } from '../../i18n/de/studio-assistants'
import { studioAssistants as en } from '../../i18n/en/studio-assistants'
import { definePlugin } from '../define'

export const studioAssistantsPlugin = definePlugin({
  id: 'studio-assistants',
  title: (m) => m.studioAssistants.title,
  uses: ['design-studio'],
  messages: { de: { studioAssistants: de }, en: { studioAssistants: en } },
  settings: {},
  menuCommands: {},
  pages: {},
  // Die Assistenten melden nichts, was andere ohne Frage wissen wollen.
  events: [],
  // Ihre Reiter im Studio: Interview, Recherche und Ideen (Schnittstelle des Studios, erweiterungen/36).
  capabilities: ['design-studio.tabs']
})
