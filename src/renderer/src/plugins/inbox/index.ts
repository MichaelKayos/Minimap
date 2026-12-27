/**
 * Renderer-Teil der Agent Inbox (erweiterungen/08): ihre Seite (erst beim Öffnen geladen) und ihre Beiträge zu den
 * Behältern des Rahmens, jeweils an dem Platz, an dem sie vorher im Rahmen stand: Stores, Suche, Fußzeile,
 * Einstellungen (seit mcp-server/09 die MCP-Konfiguration unter „MCP-Server“; ihre eigene Gruppe seit app-rahmen/87),
 * Liste und Zähler ihres Ribbon-Bereichs und Hinweise über „Alle Sessions“; dazu die Fähigkeit `agent-directory`
 * (erweiterungen/26): die Agenten der Workflows und der Rollenwahl, und `review-threads` (erweiterungen/27): die
 * Gespräche der Prüfung für den Prüfchat des Workflows.
 */
import { inboxPlugin } from '../../../../shared/plugins/inbox'
import InboxConnections from '../../components/agent-inbox/InboxConnections.vue'
import InboxAttentionLinks from '../../components/agent-inbox/InboxAttentionLinks.vue'
import InboxMessageDeliveries from '../../components/agent-inbox/InboxMessageDeliveries.vue'
import InboxPausedStatus from '../../components/agent-inbox/InboxPausedStatus.vue'
import SidebarInboxList from '../../components/agent-inbox/SidebarInboxList.vue'
import {
  inboxAgentDirectory,
  inboxFollowers,
  inboxRibbonCount,
  openInboxQuestion
} from '../../composables/use-inbox-frame'
import { inboxReviewThreads } from '../../composables/use-inbox-review-threads'
import { useInboxSearchSources } from '../../composables/use-inbox-search-sources'
import { defineRendererPlugin } from '../define'

export const inboxRenderer = defineRendererPlugin(inboxPlugin, {
  // Die Inbox gehört erst beim Öffnen zum geladenen Code.
  pages: { inbox: { load: () => import('../../components/agent-inbox/InboxView.vue') } },
  panes: {
    inboxSettings: () => import('../../components/agent-inbox/InboxSettings.vue'),
    inboxExchange: () => import('../../components/agent-inbox/InboxGeneralSettings.vue')
  },
  followers: inboxFollowers,
  searchSources: useInboxSearchSources,
  statusItems: [InboxPausedStatus],
  stdioSettings: [InboxConnections],
  sidebarLists: { inbox: SidebarInboxList },
  ribbonCount: { inbox: inboxRibbonCount },
  sessionOverviewItems: [InboxAttentionLinks],
  openQuestion: openInboxQuestion,
  capabilities: {
    'agent-directory': inboxAgentDirectory,
    'review-threads': { ...inboxReviewThreads, deliveries: InboxMessageDeliveries }
  }
})
