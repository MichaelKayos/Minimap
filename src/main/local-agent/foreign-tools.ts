/**
 * Werkzeuge selbst eingetragener MCP-Server in der eigenen Schleife (ollama-integration/11, G12, G13): Quelle
 * `foreign-mcp`. Die Server kommen nur aus Minimaps Einstellungen (`servers`), nie aus `.mcp.json`. Ein Server startet
 * erst, wenn eine Session ihn zum ersten Mal braucht (ihr erster Lauf mit Werkzeugen), je Session einmal, im
 * Arbeitsordner der Session; er endet mit der Session (`end`) oder der App (`dispose`).
 *
 * Jeder Aufruf fragt (G13): `approval: 'required'`, `readOnlyHint` des Servers zählt nicht. Ein Werkzeug gibt nie mehr
 * Rechte, als die Session hat (G28): Eine Session „nur lesen“ darf nichts freigeben, also startet sie keinen Server und
 * bekommt keines; die Schleife lehnt einen Aufruf ohne Angebot ab.
 *
 * Namen: `<server>__<werkzeug>`, Zeichen außer Buchstaben, Ziffern, `_` und `-` als `_`, höchstens 64 Zeichen. Der
 * Servername enthält kein `__` (`mcpServerName`), so stoßen zwei Server nie zusammen, und ein eigenes Werkzeug (ohne
 * `__`) wird nie verdeckt. Ändert das Bereinigen oder Kürzen den Namen, endet er auf `_` und einen kurzen Hash des
 * Originals: So bekommen `a.b` und `a_b` eines Servers verschiedene Namen, unabhängig von der Folge in `tools/list`.
 * Der Fingerabdruck einer Freigabe nennt Eintrag und Original (G35): Sie deckt nie ein anderes Werkzeug.
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { McpServer } from '../../shared/local-agent/mcp-servers'
import type { ToolRun } from '../ports/local-tools'
import type { McpClients, McpConnection, McpToolInfo } from '../ports/mcp-client'
import { approvalStep, defineTool, type LocalTool } from './registry'

/** Längster Werkzeugname für das Modell (übliche Grenze für Funktionsnamen). */
const TOOL_NAME_MAX = 64
const SEPARATOR = '__'
/** So viele Hex-Zeichen hat der Fingerabdruck aus Servereintrag und Werkzeug (G35); er verrät den Eintrag nicht. */
const FINGERPRINT_LENGTH = 12

/** So viele Hex-Zeichen hat der Hash eines geänderten Werkzeugnamens. */
const NAME_HASH_LENGTH = 8

const hex = (text: string, length: number) => createHash('sha256').update(text).digest('hex').slice(0, length)

/** Der Name eines fremden Werkzeugs im Register; ein geänderter mit dem Hash des Originals. */
function foreignToolName(server: string, tool: string): string {
  const clean = tool.replace(/[^A-Za-z0-9_-]/g, '_')
  const name = `${server}${SEPARATOR}${clean}`
  if (clean === tool && name.length <= TOOL_NAME_MAX) return name
  const suffix = `_${hex(tool, NAME_HASH_LENGTH)}`
  return name.slice(0, TOOL_NAME_MAX - suffix.length) + suffix
}

/** MCP verlangt ein Objekt als Eingabe; ohne Eingabe ein leeres. */
const foreignInput = v.optional(v.record(v.string(), v.unknown()), () => ({}))

function foreignTool(item: Running, connection: McpConnection, tool: McpToolInfo): LocalTool {
  const server = item.name
  const description = tool.description ? `[${server}] ${tool.description}` : `[${server}]`
  const serverEntry = hex(JSON.stringify([item.key, tool.name]), FINGERPRINT_LENGTH)
  return defineTool({
    name: foreignToolName(server, tool.name),
    description,
    input: foreignInput,
    schema: tool.inputSchema,
    source: 'foreign-mcp',
    approval: 'required',
    run: async (input, context) => ({
      ...approvalStep(() => connection.call(tool.name, input, context.signal)),
      serverEntry
    })
  })
}

interface Running {
  key: string
  name: string
  connection: Promise<McpConnection | undefined>
}

/** Was ein Eintrag startet; ändert er sich, startet der Server neu. */
const keyOf = (server: McpServer) => JSON.stringify(server)

export interface ForeignServers {
  /** Die Werkzeuge der Server für den Lauf `run`; startet, was der Session noch fehlt. Wirft nie. */
  tools(run: ToolRun): Promise<LocalTool[]>
  /** Das Ende der Session: schließt ihre Server. */
  end(sessionId: SessionId): Promise<void>
  /** Das Ende der App: schließt alle Server. */
  dispose(): Promise<void>
}

export function foreignServers(
  clients: McpClients,
  servers: (folder: AbsolutePath) => readonly McpServer[]
): ForeignServers {
  const sessions = new Map<SessionId, Running[]>()
  /** Zählt je Session die Enden: Endete sie, während `running` wartete, nimmt der Lauf sie nicht wieder auf. */
  const ends = new Map<SessionId, number>()

  const closeAll = (list: readonly Running[]) =>
    Promise.all(list.map(async (item) => (await item.connection)?.close())).then(() => undefined)

  function start(sessionId: SessionId, server: McpServer, folder: AbsolutePath): Running {
    const item: Running = { key: keyOf(server), name: server.name, connection: Promise.resolve(undefined) }
    item.connection = clients.connect(server, folder).then(async (reply) => {
      if ('reason' in reply) return undefined
      // Endete die Session während des Starts, endet auch der Server.
      if (!sessions.get(sessionId)?.includes(item)) {
        await reply.value.close()
        return undefined
      }
      return reply.value
    })
    return item
  }

  /** Die Server der Session nach den Einstellungen: Neue starten, Entfernte, Geänderte und Beendete schließen. */
  async function running(run: ToolRun): Promise<Running[]> {
    const wanted = servers(run.folder)
    const keys = new Set(wanted.map(keyOf))
    const before = sessions.get(run.sessionId) ?? []
    const era = ends.get(run.sessionId)
    const alive = await Promise.all(before.map(async (item) => (await item.connection)?.open() ?? false))
    if (ends.get(run.sessionId) !== era) return []
    const kept = before.filter((item, index) => alive[index] && keys.has(item.key))
    void closeAll(before.filter((item) => !kept.includes(item)))
    const known = new Set(kept.map((item) => item.key))
    const list = [...kept]
    sessions.set(run.sessionId, list)
    for (const server of wanted) if (!known.has(keyOf(server))) list.push(start(run.sessionId, server, run.folder))
    // Die Folge der Einstellungen, nicht die des Starts.
    return wanted.flatMap((server) => list.filter((item) => item.key === keyOf(server)))
  }

  async function toolsOf(item: Running): Promise<LocalTool[]> {
    const connection = await item.connection
    const listed = connection ? await connection.tools() : undefined
    if (!connection || !listed || 'reason' in listed) return []
    return listed.value.map((tool) => foreignTool(item, connection, tool))
  }

  return {
    async tools(run) {
      if (run.readOnly) return []
      const list = await running(run)
      return (await Promise.all(list.map(toolsOf))).flat()
    },
    async end(sessionId) {
      const list = sessions.get(sessionId) ?? []
      sessions.delete(sessionId)
      ends.set(sessionId, (ends.get(sessionId) ?? 0) + 1)
      await closeAll(list)
    },
    async dispose() {
      const all = [...sessions.values()].flat()
      sessions.clear()
      await closeAll(all)
    }
  }
}
