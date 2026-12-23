import { pullRequestMessages } from '../../i18n/pull-requests'
import { definePlugin } from '../define'

export const pullRequestsPlugin = definePlugin({
  id: 'pull-requests',
  title: (m) => m.pullRequests.title,
  events: [],
  messages: pullRequestMessages,
  settings: {},
  menuCommands: {
    'new-pr-work-context': {
      title: (m) => m.pullRequests.newWorkContext,
      keys: 'Mod+Alt+N',
      scope: 'app',
      enabled: (s) => s.inEnvironment,
      menu: 'file',
      section: 'file',
      window: true,
      before: 'new-terminal',
      overview: { area: 'general', before: 'app-search' }
    }
  },
  pages: { pullRequests: {} },
  ribbonAreas: {
    'pull-requests': {
      title: (m) => m.pullRequests.title,
      icon: 'branch',
      searchIcon: 'branch',
      overview: true,
      page: 'pullRequests',
      before: 'studio',
      fallbackBefore: 'projectMap'
    }
  }
})
