/**
 * Der Server `minimap` im Thread von Codex (agenten-zugriff/27, vorher `minimap-interactions`,
 * agent-driven-interactions/41): Codex hält einen App Server je Unterhaltung; die Server eines Threads stehen im
 * `config` von `thread/start` und `thread/resume` (`codexThreadConfig`). Das Token gilt je App Server
 * (`./process.ts`) und endet mit ihm.
 *
 * Codex fragt die Liste der Werkzeuge einmal je App Server und übergeht `list_changed` (gemessen mit 0.175.0,
 * agenten-zugriff/23). Ob der Thread den Server hat, sagt `mcpServerStatus/list`; gefragt nur mit `serverName` und
 * erst nach dem Binden: Eine frühe Abfrage ohne Namen startete in Spike 06 einen zweiten Serverprozess.
 *
 * Die Fähigkeit „Interaktionen“ bietet nur ein separat qualifizierter Server an (`offeredBy`, wie Schreib- und
 * Freigabeprofil); die echte Erkennung setzt das nie, solange der Modellzug unbelegt ist (Ticket 25). Die Werkzeuge der
 * Interaktionsseiten hat Codex trotzdem, sobald sie für den Ordner an sind: Sie stehen am Server `minimap`, den jede
 * Unterhaltung bekommt.
 */
import * as v from 'valibot'
import { AGENT_API_SERVER } from '../../../shared/agent-api/server-identity'
import { isInteractionsTool } from '../../../shared/agent-api/session-server'
import { isOperationTool } from '../../../shared/agent-api/session-tools'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { Rpc } from './rpc'

type Support = NonNullable<NativeCapabilities['features']['interactions']>

/** Was der Thread über den Server meldet: ohne ihn, mit ihm oder mit ihm und den Interaktionsseiten. */
type ThreadServer = 'missing' | 'connected' | 'interactions'

/**
 * Bietet dieser Server die Fähigkeit an? Nur ein separat qualifizierter (`interactions`, wie Schreib- und
 * Freigabeprofil) in der qualifizierten Version.
 */
export const offeredBy = (server: { interactions?: boolean; version: string }, qualified: string): boolean =>
  server.interactions === true && server.version === qualified

const serverEntry = v.looseObject({
  name: v.string(),
  runtimeStatus: v.optional(v.string()),
  tools: v.optional(v.record(v.string(), v.unknown()), {})
})
const serverStatus = v.object({ data: v.array(serverEntry) })

/**
 * Fragt den Thread nach `minimap`. Es zählt nur genau ein verbundener Eintrag mit ausschließlich Werkzeugen der
 * Agenten-API; eine Abweisung, eine unlesbare Antwort und alles andere ist `missing`.
 */
async function threadServer(rpc: Pick<Rpc, 'call'>, threadId: string): Promise<ThreadServer> {
  const params = { threadId, serverName: AGENT_API_SERVER.name, detail: 'toolsAndAuthOnly' }
  const reply = await rpc.call('mcpServerStatus/list', params, true)
  const parsed = v.safeParse(serverStatus, 'value' in reply ? reply.value : undefined)
  if (!parsed.success) return 'missing'
  const [entry, ...more] = parsed.output.data.filter(({ name }) => name === AGENT_API_SERVER.name)
  if (more.length > 0 || entry?.runtimeStatus !== 'connected') return 'missing'
  const tools = Object.keys(entry.tools)
  if (tools.length === 0 || !tools.every(isOperationTool)) return 'missing'
  return tools.some(isInteractionsTool) ? 'interactions' : 'connected'
}

/** Was der Thread eines App Servers zuletzt meldete, solange es ihn gibt. */
const reported = new WeakMap<object, { threadId: string; state: Promise<ThreadServer> }>()

/** `threadServer`, gemerkt für `isOwnServer`. */
export function reportThreadServer(rpc: Pick<Rpc, 'call'>, threadId: string): Promise<ThreadServer> {
  const state = threadServer(rpc, threadId)
  reported.set(rpc, { threadId, state })
  return state
}

/**
 * Ist `minimap` in diesem App Server der Server, den die App ihm gab? Nur wenn er einen bekam und der Thread ihn mit
 * genau den Werkzeugen der Agenten-API meldet: Ein Projekt kann einen eigenen Server so nennen. Meldete ihn der Thread
 * beim Binden noch nicht, fragt die App noch einmal.
 */
export async function isOwnServer(rpc: Pick<Rpc, 'call' | 'minimap'>): Promise<boolean> {
  const first = reported.get(rpc)
  if (!rpc.minimap || !first) return false
  if ((await first.state) !== 'missing') return true
  return (await reportThreadServer(rpc, first.threadId)) !== 'missing'
}

/** Die Fähigkeit: angeboten unbestätigt, bis der Status des Threads die Werkzeuge nennt oder nicht nennt. */
export function interactionsSupport(offered: boolean, seen: ThreadServer | undefined): Support {
  if (!offered) return 'unsupported'
  if (seen === undefined) return 'unconfirmed'
  return seen === 'interactions' ? 'confirmed' : 'unsupported'
}
