/**
 * Renderer-Teil der Agent Inbox (erweiterungen/08): ihre Seite (erst beim Öffnen geladen) und ihre Beiträge zu den
 * Behältern des Rahmens, jeweils an dem Platz, an dem sie vorher im Rahmen stand: Stores, Suche, Fußzeile,
 * Einstellungen, Liste und Zähler ihres Ribbon-Bereichs, Hinweise über „Alle Sessions“ und die Agenten der
 * Workflows.
 */
import { inboxPlugin } from '../../../../shared/plugins/inbox'
import InboxAttentionLinks from '../../components/agent-inbox/InboxAttentionLinks.vue'
import InboxPausedStatus from '../../components/agent-inbox/InboxPausedStatus.vue'
import InboxSettingsLink from '../../components/agent-inbox/InboxSettingsLink.vue'
import SidebarInboxList from '../../components/agent-inbox/SidebarInboxList.vue'
import { inboxAgentProfiles, inboxFollowers, inboxRibbonCount } from '../../composables/use-inbox-frame'
import { useInboxSearchSources } from '../../composables/use-inbox-search-sources'
import { defineRendererPlugin } from '../define'

export const inboxRenderer = defineRendererPlugin(inboxPlugin, {
  // Die Inbox gehört erst beim Öffnen zum geladenen Code.
  pages: { inbox: { load: () => import('../../components/agent-inbox/InboxView.vue') } },
  commands: {},
  followers: inboxFollowers,
  searchSources: useInboxSearchSources,
  statusItems: [InboxPausedStatus],
  folderSettings: [InboxSettingsLink],
  sidebarLists: { inbox: SidebarInboxList },
  ribbonCount: { inbox: inboxRibbonCount },
  sessionOverviewItems: [InboxAttentionLinks],
  agentProfiles: inboxAgentProfiles
})
