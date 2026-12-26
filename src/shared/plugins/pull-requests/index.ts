import * as v from 'valibot'
import { catalogType, definePlugin } from '../define'
import { pullRequestEvents } from './events'
import type { pullRequestsMessages } from './messages'

export const pullRequestsPlugin = definePlugin({
  id: 'pull-requests',
  title: (m) => m.pullRequests.title,
  // Aus dem Vergleich beim regelmäßigen Lesen (workflows/71).
  events: pullRequestEvents,
  // Lesen und Sessions dazu für die Fernsteuerung und die Übergabe an den Autopiloten (remote-control/12, 13, 23).
  capabilities: ['pull-request-view', 'pull-request-sessions', 'pull-request-handover'],
  // Die Fachtexte lädt usePrMessages erst mit der jeweiligen Ansicht.
  catalog: catalogType<typeof pullRequestsMessages>(),
  settings: {
    /** So viele Pull Requests beansprucht dieser Rechner höchstens zugleich, über alle Umgebungen (workflows/86). */
    pullRequestsAtOnce: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(50)), 3),
    /** Der Abstand, in dem Minimap GitHub für die Autopiloten liest, in Minuten (ADR 0050). */
    pullRequestsInterval: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(60)), 5)
  },
  settingLabels: (m) => ({ pullRequestsAtOnce: m.pullRequests.atOnce, pullRequestsInterval: m.pullRequests.interval }),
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
  pages: { pullRequests: { title: (m) => m.pullRequests.title } },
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
