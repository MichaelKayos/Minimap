/**
 * Die Inbox am MCP-Endpunkt unter `/mcp/inbox` (mcp-server/05, Spec Q1, Q15, Q18, ADR 0020): dieselben Werkzeuge,
 * Schemas, Gründe und Antworten wie das stdio-Programm `minimap-inbox` (`./reply.ts`, `inboxMcpTools`). HTTP ist nur
 * eine weitere Verbindung zum Koordinator der App: Jede MCP-Sitzung bekommt je Umgebung eine eigene Verbindung
 * (`connect`) mit eigenem, flüchtigem Schlüssel und der Herkunft `http`. So durchläuft ein HTTP-Client dieselbe
 * Anmeldung (`register_agent`) und dieselbe lokale Freigabe wie ein stdio-Client und steht mit Herkunft „HTTP“ in der
 * Liste der Verbindungen. Das Token des Endpunkts öffnet nur den Endpunkt; zwei Clients mit demselben Token sind zwei
 * Verbindungen und zwei Identitäten.
 *
 * Der Ordner kommt aus `X-Minimap-Folder`: ohne ihn `folder-missing`, als nicht erweiterte Variable (`${PWD}`)
 * `folder-unexpanded`; liegt er weder in einer offenen Umgebung noch in einem Worktree ihres Repositorys
 * (`openFolderOf`), `folder-not-open`, und nichts erreicht den Koordinator. Verbunden wird mit dem Checkout des
 * Ordners: Einen Worktree ordnet der Koordinator wie über stdio über den bestätigten Stamm zu; ohne ihn lehnt er ab
 * (`conflict`). Endet die Sitzung, endet ihre Verbindung (`closed`);
 * `dispose` beendet alle (Server ausgehängt, App endet). Ein Aufruf, dessen Sitzung währenddessen endet, geht nicht
 * mehr an den Koordinator (`unavailable`); eine Verbindung, die dabei noch entstand, endet mit.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type {
  InboxConnection,
  InboxHttpParts,
  InboxHttpServer,
  InboxIdentity,
  InboxResult
} from '../../ports/inbox-host'
import type { McpClient } from '../../ports/mcp-endpoint'
import { newInboxIdentity } from '../app-data/inbox-pipe'
import { folderHeaderRefusal, openFolderOf } from '../mcp-http/open-folder'
import { INBOX_SERVER, inboxReply } from './reply'

type Opening = Promise<InboxResult<InboxConnection>>

function folderReply(reason: 'folder-missing' | 'folder-unexpanded' | 'folder-not-open') {
  return { isError: true, structured: { reason }, text: reason }
}

/** Ein Aufruf, dessen Sitzung währenddessen endete (getrennt, `DELETE`, ausgehängt): Er geht nicht mehr hinaus. */
const ended = () => inboxReply({ reason: 'unavailable' })

export function inboxHttpServer(options: InboxHttpParts): InboxHttpServer {
  /** Je Sitzung und Umgebung eine Verbindung; der Schlüssel hält beides. */
  const open = new Map<string, { session: string; opening: Opening }>()
  /** Laufende Aufrufe; endet ihre Sitzung, merken sie es nach jedem Warten (`gone`). */
  const running = new Set<{ session: string; gone: boolean }>()

  function connection(session: string, environment: AbsolutePath): Opening {
    const key = session + '\0' + environment
    const known = open.get(key)
    if (known) return known.opening
    const identity: InboxIdentity = { ...newInboxIdentity(), ephemeral: true, origin: 'http' }
    const opening = options.connect(environment, identity)
    open.set(key, { session, opening })
    // Eine abgelehnte Verbindung bleibt nicht stehen: Der nächste Aufruf versucht es neu.
    void opening.then((result) => {
      if ('reason' in result && open.get(key)?.opening === opening) open.delete(key)
    })
    return opening
  }

  function end(matches: (session: string) => boolean): void {
    for (const call of running) if (matches(call.session)) call.gone = true
    for (const [key, entry] of open) {
      if (!matches(entry.session)) continue
      open.delete(key)
      void entry.opening.then((result) => {
        if ('value' in result) result.value.close()
      })
    }
  }

  return {
    ...INBOX_SERVER,
    tools: () => options.tools.map((tool) => ({ ...tool, inputSchema: { ...tool.inputSchema } })),
    async call({ tool, arguments: input, client, folder }) {
      const refused = folderHeaderRefusal(folder)
      if (refused || folder === undefined) return folderReply(refused ?? 'folder-missing')
      const call = { session: client.session, gone: false }
      running.add(call)
      try {
        const opened = await openFolderOf(folder, options.environments(), options.platform)
        if (call.gone) return ended()
        if (opened === undefined) return folderReply('folder-not-open')
        const linked = await connection(client.session, opened.checkout)
        if (call.gone) return ended()
        if ('reason' in linked) return inboxReply(linked)
        return inboxReply(await linked.value.request({ name: tool, arguments: input }))
      } finally {
        running.delete(call)
      }
    },
    closed: (client: McpClient) => end((session) => session === client.session),
    dispose: () => end(() => true)
  }
}
