import { logRules } from '../../sessions/log-policy'
import { catalogType, definePlugin } from '../define'
import type { harnessDetailsMessages } from './messages'
import * as v from 'valibot'
export const harnessDetailsPlugin = definePlugin({
  id: 'harness-details',
  title: (m) => m.harnessDetails.title,
  catalog: catalogType<typeof harnessDetailsMessages>(),
  settings: {
    alwaysSaveLogs: v.optional(v.boolean(), false),
    harnessRules: v.optional(logRules, () => ({ global: [], projects: [] }))
  },
  settingLabels: (m) => ({ alwaysSaveLogs: m.harnessDetails.alwaysSave }),
  menuCommands: {},
  pages: { harnessDetails: { hidden: true, title: (m) => m.harnessDetails.title } },
  events: []
})
