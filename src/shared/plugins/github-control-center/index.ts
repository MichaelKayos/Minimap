import { catalogType, definePlugin } from '../define'
import type { githubControlCenterMessages } from './messages'

/** Die GitHub-Ansicht nutzt die Projektbindung und alle Freigaben der PR-Erweiterung. */
export const githubControlCenterPlugin = definePlugin({
  id: 'github-control-center',
  title: (m) => m.githubCenter.title,
  uses: ['pull-requests'],
  catalog: catalogType<typeof githubControlCenterMessages>(),
  settings: {},
  menuCommands: {},
  pages: { githubControlCenter: { title: (m) => m.githubCenter.title } },
  events: []
})
