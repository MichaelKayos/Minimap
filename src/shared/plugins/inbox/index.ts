/**
 * Die Agent Inbox als Kern-Erweiterung (erweiterungen/08, Spike 02): ihre fünf Bereiche des Vertrags mit den alten
 * Kanälen (`inbox.*`, `inbox-access.*` …), ihr Katalog, die Seite `inbox` mit Filter, die Suche in der Seite
 * (`inbox-search`) und ihr Ribbon-Bereich mit Übersicht. Haupt- und Renderer-Teil stehen in
 * `src/main/ipc/plugins/inbox/` und `src/renderer/src/plugins/inbox/`; ihre übrigen Dateien bleiben, wo sie
 * waren.
 */
import { catalogType, definePlugin } from '../define'
import type { inboxMessages } from './messages'
import { inboxEvents } from './events'

export const inboxPlugin = definePlugin({
  id: 'inbox',
  title: (m) => m.inbox.title,
  catalog: catalogType<typeof inboxMessages>(),
  settings: {},
  menuCommands: {},
  uiCommands: {
    // Strg+F auf der Seite der Inbox: ihr Filter (suche/07, Q13); in der Übersicht vor „Gehe zu“.
    'inbox-search': {
      title: (m) => m.inbox.search,
      keys: 'Mod+F',
      scope: 'inbox',
      overview: { area: 'search', before: 'go-backToGrid', where: (m) => m.inbox.title }
    }
  },
  // Die Inbox gehört erst beim Öffnen zum geladenen Code; Strg+F nimmt dort der Filter der Seite.
  pages: { inbox: { filter: true, title: (m) => m.inbox.title } },
  // Zustellung für den Workflow und die Agenten der Workflows und der Rollenwahl (erweiterungen/26).
  // Unterhaltungen und Agenten für *Remote Control* (remote-control/80, 81).
  capabilities: ['message-delivery', 'agent-directory', 'review-threads', 'inbox-chats', 'agent-profiles'],
  // `inbox.message-received` und `inbox.message-answered` (architecture/127, `./events.ts`).
  events: inboxEvents,
  // Im Ribbon nach dem Feature Backlog, vor Workflows; ihre Seite ist die Übersicht (app-rahmen/64).
  ribbonAreas: {
    inbox: {
      title: (m) => m.inbox.title,
      icon: 'inbox',
      searchIcon: 'chat',
      overview: true,
      page: 'inbox',
      before: 'workflows'
    }
  }
})
