/**
 * Der MCP-Prozess `minimap-interactions` (agent-driven-interactions/02): hat
 * selbst keine Rechte und speichert nichts. Beim Start verbindet er sich mit
 * der Pipe des Gateways, löst das Token einmal ein (mit `pid`, `ppid`, `cwd`)
 * und löscht es aus seiner Umgebung; danach reicht er jeden Werkzeugaufruf über
 * diese Verbindung weiter. Nur diese Datei kennt den Server des MCP-SDK; den Transport über
 * stdio baut der Server-Modus der App (`../mcp-server-process.ts`).
 *
 * Ergebnisse stehen in `structuredContent` und inhaltsgleich als JSON-Text;
 * fachliche Abweisungen sind Werkzeugfehler mit Grund aus dem Vertrag, ein
 * unbekanntes Werkzeug ist ein JSON-RPC-Fehler. Bricht der Agent einen Aufruf
 * ab (`notifications/cancelled`), schickt der Prozess `cancel` an das Gateway.
 */
import { connect } from 'node:net'
import type { Readable } from 'node:stream'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError } from '@modelcontextprotocol/sdk/types.js'
import * as v from 'valibot'
import {
  INTERACTIONS_PIPE_VARIABLE,
  INTERACTIONS_SERVER,
  INTERACTIONS_SKILL_VARIABLE,
  INTERACTIONS_TOKEN_VARIABLE,
  interactionPipeReplySchema,
  isInteractionTool,
  type InteractionPipeReply
} from '../../../shared/interactions/mcp'
import { docsPathOf } from '../../../shared/interactions/docs/paths'
import { refuse, type Refusal } from '../../../shared/interactions/reasons'
import { interactionToolDescriptors } from './tools'

interface ServerIo {
  /** Die Umgebung des Prozesses; das Token wird daraus gelöscht. */
  env: Record<string, string | undefined>
  transport: Transport
  /** stdin des Prozesses: Schließt `claude` sie, endet der Server; der SDK-Transport bemerkt das nicht selbst. */
  input?: Readable
  pid: number
  ppid: number
  cwd: string
}

/** Für den Agenten: was ein `unavailable` bei jedem Aufruf heißt (Neustart dieses Prozesses mitten im Lauf). */
export const SERVER_INSTRUCTIONS =
  'Minimap interactive pages. If every tool returns unavailable after this server restarted, ' +
  "this run's access is used up: do not retry, ask the user in the conversation; the next run gets access again."

/**
 * Mit eingeschaltetem Skill (Ticket 14, Q49) zusätzlich: wie ein Skill erst Name und Zweck, den Text holt der Agent
 * selbst über get_docs. Ausgeschaltet bleibt die Anweisung wie ohne Skill.
 */
const SKILL_INSTRUCTIONS =
  'The user enabled the skill minimap-interactions. Before you offer or create a page, read get_docs ' +
  '{"path":"skill"} once in this run and follow it; short factual answers stay in the conversation.'

/** Die Anweisung des Servers; mit Skill um dessen Hinweis ergänzt. */
const serverInstructions = (skill: boolean): string =>
  skill ? `${SERVER_INSTRUCTIONS} ${SKILL_INSTRUCTIONS}` : SERVER_INSTRUCTIONS

/**
 * Steigt mit jeder Erweiterung der Werkzeuge (Q90); 1.1: Kurzformat (agent-driven-interactions/42);
 * 1.3: Blatt `compare` im Compose-Baum (agent-driven-interactions/36);
 * 1.6: budget, scope und die Blätter text und plan (agent-driven-interactions/43);
 * 1.7: Datenknoten im Compose-Baum (agent-driven-interactions/37);
 * 1.8: sources, bug und handoff mit den Blättern many und single, Text einzeilig (agent-driven-interactions/45);
 * 1.9: Kurztyp `style` (agent-driven-interactions/47);
 * 1.10: Katalog der Standardvorlagen mit list_templates, get_template, create_from_template (agent-driven-interactions/13);
 * 1.11: matrix und batch (agent-driven-interactions/44);
 * 1.12: Kurztyp architecture, Zweck report und Modus informational (agent-driven-interactions/50);
 * 1.13: get_docs und der Skill minimap-interactions (agent-driven-interactions/14);
 * 1.14: Inhaltstyp quiz mit Zweck quiz, Modus informational im Umfang (agent-driven-interactions/28);
 * 1.16: api, API-Verträge und Verbraucher vergleichen (agent-driven-interactions/54);
 * 1.20: Quizaufgaben Zuordnung, Reihenfolge, Lückentext und Bildmarkierung (agent-driven-interactions/39);
 * 1.21: Kurztyp `report`, Befunde mit Beleg oder Lücke und Prüfungen (agent-driven-interactions/30);
 * 1.22: database, Datenmodell und Migrationsvorschlag (agent-driven-interactions/55);
 * 1.24: Kurztyp grilling, Fragerunde mit Empfehlungen und Rückfrage (agent-driven-interactions/15);
 * 1.27: quiz_result nach ausdrücklicher Freigabe eines Versuchs, aggregate mit provisional (agent-driven-interactions/29);
 * 1.28: failure, Ausfallstrategien mit gerechneter Zeitachse (agent-driven-interactions/56);
 * 1.29: Kurztyp `impact`, Änderungsfolgen und Testumfang (agent-driven-interactions/58);
 * 1.32: access, Rechtevorschläge pro Rolle ohne Rechtevergabe (agent-driven-interactions/57);
 * 1.33: grilling mit Dokument der Übernahme `document.path` (agent-driven-interactions/16);
 * 1.34: Quizpool, Zeitgrenze, Widerspruch als request quiz_objection und Neubewertung (agent-driven-interactions/32);
 * 1.37: database mit Spalten, Schlüsseln und Zieltabelle `targetTableId` (agent-driven-interactions/55);
 * 1.38: Beispiel und Fehlerfälle je Kurztyp in get_docs, `docs` in get_capabilities und Toolfehlern, knappe
 *   Werkzeugbeschreibung (agent-driven-interactions/46);
 * 1.39: update_interaction mit Teilersetzungen `sections`, Versionshistorie (agent-driven-interactions/17);
 * 1.41: architecture mit Fassungen aus dem C4-Editor des Nutzers (agent-driven-interactions/51);
 * 1.42: get_state mit `live` für einzeln freigegebene Felder, Markierungen als feedback mit Anker
 *   (agent-driven-interactions/18);
 * 1.43: Projektinhalte mit Art in `content.files` einer Custom-Seite, gelesen über `minimap.file`
 *   (agent-driven-interactions/19);
 * 1.46: `document.kind` der Fragerunde für Ticket, ADR, Konfiguration (`pointer`) und Entscheidungsprotokoll
 *   (agent-driven-interactions/38);
 * 1.49: report mit erneut geprüften Befunden `rechecked` und Ticket des Folgeauftrags `ticket`, Ereignis request
 *   report_ticket nach Vorschau und Bestätigung (agent-driven-interactions/31);
 * 1.52: Kurztyp `adr`, Architekturentscheidung mit Nachteil, Begründung, Wiedervorlage und Modellstand
 *   (agent-driven-interactions/53);
 * 1.53: eigene Vorlagen im Katalog, `origin` und `scope` personal, project und team; Teamvorlagen aus
 *   `.minimap/templates/` bei jedem Lesen geprüft (agent-driven-interactions/23);
 * 1.58: define_component mit validate und save, unveränderliche Versionen je Umgebung, list_templates und
 *   get_template mit `kind: "component"` (agent-driven-interactions/59);
 * 1.59: Kurztyp `component`, eigene Definition über componentId und genaue Version mit neuem Gegenstand verwenden,
 *   Antwort {componentId, version, values}; Herkunft `own` der Definitionen (agent-driven-interactions/60, Q95).
 * 1.60: architecture mit Prüfung der Belege und dem Ereignis request architecture_order aus bestätigten Hinweisen
 *   nach Vorschau, höchstens einmal je Bestätigung (agent-driven-interactions/52).
 * 1.61: create_interaction nennt `link` (`minimap://interaction/<id>`) für das Terminal (agent-driven-interactions/34);
 *   get_docs 24 nennt ihn und sagt, dass content.network noch nicht verfügbar ist (35). Auch Terminal- und
 *   Hintergrund-Starts von Claude bekommen den Server über `--mcp-config` (Q96).
 * 1.62: get_docs 25 nennt für `minimap.file` auch `too-large` und `not-text` (Review B34).
 */
const SERVER_VERSION = '1.62.0'

type Reply = { value: Record<string, unknown> } | Refusal
const gone: Reply = refuse('unavailable')

/** Die Verbindung zum Gateway: Anfrage mit fortlaufender ID, Antwort zur ID; nach dem Ende `unavailable`. */
interface Gateway {
  send(message: object, signal?: AbortSignal): Promise<Reply>
  close(): void
}

/** Ein Grund des Gateways mit Feldpfad und Korrekturregel, ohne weitere Felder. */
const refusalOf = ({ reason, path, rule, check }: Extract<InteractionPipeReply, { reason: unknown }>): Refusal => ({
  ...refuse(reason, path),
  ...(rule !== undefined && { rule }),
  ...(check !== undefined && { check })
})

function parsedReply(line: string): InteractionPipeReply | undefined {
  try {
    const read = v.safeParse(interactionPipeReplySchema, JSON.parse(line))
    return read.success ? read.output : undefined
  } catch {
    return undefined
  }
}

function gatewayAt(address: string): Promise<Gateway | undefined> {
  return new Promise((ready) => {
    const waiting = new Map<number, (reply: Reply) => void>()
    let next = 1
    let open = false
    let buffer = ''
    const socket = connect(address)
    function send(message: object, signal?: AbortSignal): Promise<Reply> {
      if (!open) return Promise.resolve(gone)
      const id = next++
      socket.write(`${JSON.stringify({ ...message, id })}\n`)
      signal?.addEventListener('abort', () => void send({ op: 'cancel', call: id }), { once: true })
      return new Promise((done) => waiting.set(id, done))
    }
    socket.once('connect', () => {
      open = true
      ready({ send, close: () => socket.end() })
    })
    socket.setEncoding('utf8')
    socket.on('error', () => ready(undefined))
    // Ohne Gateway bekommt jeder offene Aufruf `unavailable`, keiner wartet weiter.
    socket.on('close', () => {
      open = false
      const left = [...waiting.values()]
      waiting.clear()
      left.forEach((done) => done(gone))
    })
    socket.on('data', (chunk: string) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const reply of lines.map(parsedReply)) {
        if (!reply || reply.id === null) continue
        waiting.get(reply.id)?.('reason' in reply ? refusalOf(reply) : { value: reply.value })
        waiting.delete(reply.id)
      }
    })
  })
}

/** Ergebnis oder Werkzeugfehler: `structuredContent` und derselbe JSON-Text. */
function toolResult(reply: Reply | (Refusal & { docs: string })) {
  const data = 'reason' in reply ? reply : reply.value
  return {
    isError: 'reason' in reply,
    structuredContent: data,
    content: [{ type: 'text' as const, text: JSON.stringify(data) }]
  }
}

async function redeemAt(io: ServerIo): Promise<{ gateway?: Gateway; bound: Reply }> {
  const address = io.env[INTERACTIONS_PIPE_VARIABLE]
  const token = io.env[INTERACTIONS_TOKEN_VARIABLE]
  delete io.env[INTERACTIONS_TOKEN_VARIABLE]
  if (!token) return { bound: refuse('unauthorized') }
  const gateway = address ? await gatewayAt(address) : undefined
  if (!gateway) return { bound: gone }
  return { gateway, bound: await gateway.send({ op: 'redeem', token, pid: io.pid, ppid: io.ppid, cwd: io.cwd }) }
}

/** Bedient MCP über `io.transport`, bis der Agent die Verbindung schließt. */
export async function runInteractionsServer(io: ServerIo): Promise<void> {
  const redeemed = redeemAt(io)
  const server = new Server(
    { name: INTERACTIONS_SERVER, version: SERVER_VERSION },
    { capabilities: { tools: {} }, instructions: serverInstructions(io.env[INTERACTIONS_SKILL_VARIABLE] === '1') }
  )
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: interactionToolDescriptors.map((tool) => ({
      ...tool,
      inputSchema: { ...tool.inputSchema, type: 'object' as const }
    }))
  }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => {
    // Ein Protokollfehler, kein fachlicher: Dieses Werkzeug gibt es hier nicht.
    if (!isInteractionTool(params.name)) throw new McpError(ErrorCode.InvalidParams, 'Unknown tool')
    const { gateway, bound } = await redeemed
    if (!gateway || 'reason' in bound) return toolResult(bound)
    const input = params.arguments ?? {}
    const reply = await gateway.send({ op: 'call', tool: params.name, input }, extra.signal)
    // Ein abgewiesener Inhalt nennt den Abschnitt von get_docs, der ihn beschreibt (46).
    const docs = 'reason' in reply ? docsPathOf(params.name, input, reply) : undefined
    return toolResult(docs && 'reason' in reply ? { ...reply, docs } : reply)
  })
  const closed = new Promise<void>((done) => {
    server.onclose = done
  })
  await server.connect(io.transport)
  const end = () => void server.close()
  io.input?.once('end', end)
  if (io.input?.readableEnded) end()
  await closed
  io.input?.off('end', end)
  // Endet der Prozess, endet die Verbindung und mit ihr jedes offene Warten.
  ;(await redeemed).gateway?.close()
}
