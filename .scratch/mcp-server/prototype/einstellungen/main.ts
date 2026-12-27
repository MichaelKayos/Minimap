// Clickdummy mcp-server/02: Einstellungsgruppe „MCP-Server“ mit Endpunkt, Server, Im Projekt und Ohne laufende App
// (stdio). `npm run clickdummy -- mcp-server/einstellungen`, statisch `npm run clickdummy:build -- mcp-server/einstellungen`.
// Zustände und Randfälle in zustaende.ts, Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import { installEndpoint } from './endpunkt'
import { installProject } from './projekt'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Einstellungen.vue'),
  // Die MCP-Konfiguration der Inbox (InboxConnections.vue, unter *stdio*) und die Zugriffe ihrer Einstellungen
  // (Zustand inbox-verweis) lesen über den Transport.
  // Endpunkt und Einrichtung im Projekt antworten wie der Hauptprozess (endpunkt.ts, projekt.ts); die echte Gruppe
  // zeigt sie mit den echten Stores.
  data: (sample) => {
    installEndpoint(sample)
    installProject(sample)
    sample.answer(contract.inboxAccess.configuration, ({ verify }) => ({
      value: {
        configuration: JSON.stringify(
          {
            mcpServers: {
              'minimap-inbox': {
                command: '/Applications/Minimap.app/Contents/Resources/inbox',
                args: ['--environment', '/Users/lea/code/nordlicht']
              }
            }
          },
          null,
          2
        ),
        environment: '/Users/lea/code/nordlicht',
        version: 2,
        installed: true,
        verified: verify
      }
    }))
    sample.answer(contract.inboxAccess.list, () => ({ value: { grants: [], trust: 'approval' } }))
    // Der Zustand inbox-verweis wählt den Abschnitt der Inbox-Einstellungen; die Inbox merkt ihn sich.
    sample.answer(contract.inbox.updateView, () => true)
  },
  // Die Lastdaten (zwölf Clients, 200 Aufrufe je Server) wählt der Endpunkt selbst über `load` (endpunkt.ts). Die
  // leere Funktion schaltet den Schalter im Panel frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})
