import { catalogType, definePlugin } from '../define'
import type { gitControlCenterMessages } from './messages'

/** Die optionale Hauptseite nutzt dieselben Lesebefehle wie die feste Git-Leiste. */
export const gitControlCenterPlugin = definePlugin({
  id: 'git-control-center',
  title: (m) => m.gitCenter.title,
  uses: ['git'],
  catalog: catalogType<typeof gitControlCenterMessages>(),
  settings: {},
  menuCommands: {},
  pages: { gitControlCenter: { title: (m) => m.gitCenter.title } },
  events: []
})
