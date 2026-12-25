/**
 * Azure DevOps als Kern-Erweiterung (azure-devops/02, ADR 0057): Bereich `azureDevOps` des Vertrags, die Seite
 * `azureDevOps` und der Ribbon-Bereich `azure-devops` mit der Seite als Übersicht. Die Id des Bereichs und die Kanäle
 * sind gemerkt: nie umbenennen. Haupt- und Renderer-Teil stehen in `src/main/ipc/plugins/azure-devops/` und
 * `src/renderer/src/plugins/azure-devops/`.
 */
import { catalogType, definePlugin } from '../define'
import type { azureDevOpsMessages } from './messages'

export const azureDevOpsPlugin = definePlugin({
  id: 'azure-devops',
  title: (m) => m.azureDevOps.title,
  catalog: catalogType<typeof azureDevOpsMessages>(),
  settings: {},
  capabilities: ['pull-request-source'],
  menuCommands: {},
  events: [],
  pages: { azureDevOps: { title: (m) => m.azureDevOps.title } },
  ribbonAreas: {
    'azure-devops': {
      title: (m) => m.azureDevOps.title,
      icon: 'ticket',
      searchIcon: 'ticket',
      overview: true,
      page: 'azureDevOps',
      before: 'studio',
      fallbackBefore: 'projectMap'
    }
  }
})
