/**
 * Die Assistenten des Studios als Kern-Erweiterung (erweiterungen/31): Interviews, Personas, Ideen und Recherche-Pool,
 * standardmäßig an und abschaltbar. Sie nutzen das Design-Studio (`uses`): Ist es aus, stehen sie als „braucht
 * Design-Studio“ und starten nicht. Ihre Reiter tragen sie dem Studio über `design-studio.tabs` bei.
 *
 * Die Namen bleiben (Entscheidung 4, `docs/breaking-changes.md`): die Bereiche `interviews.*`, `ideation.*`,
 * `personas.*` und `research-pool.*`, der Katalog `studioAssistants` und die Formate unter `.minimap/studio/`. Der
 * Workflow-Assistent bleibt Kern (Entscheidung 2).
 */
import { catalogType, definePlugin } from '../define'
import type { studioAssistantsMessages } from './messages'

export const studioAssistantsPlugin = definePlugin({
  id: 'studio-assistants',
  title: (m) => m.studioAssistants.title,
  uses: ['design-studio'],
  catalog: catalogType<typeof studioAssistantsMessages>(),
  settings: {},
  menuCommands: {},
  pages: {},
  // Die Assistenten melden nichts, was andere ohne Frage wissen wollen.
  events: [],
  // Ihre Reiter im Studio: Interview, Recherche und Ideen (Schnittstelle des Studios, erweiterungen/36).
  capabilities: ['design-studio.tabs']
})
