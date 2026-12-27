/**
 * Wer eine Operation der Agenten-API ruft, so wie Minimap ihn erkennt (agenten-zugriff/07, ADR 0034,
 * `.scratch/agenten-zugriff/specs/agenten-api.md` „Aufrufer“). Erkannt wird er am Tor (Ticket 15); hier stehen
 * nur die Formen und die Kennung, an der ein Zugriff hängt.
 *
 * - `minimap-agent`: ein eigener Agent mit stabiler Kennung (`agentId`, das Agentenprofil der Inbox, M9), mit
 *   Session oder ohne (das Mini-Brain ruft das Tor direkt). Ein Zugriff hängt am Agenten und an der Umgebung,
 *   alle seine Sessions erben sie.
 * - `external`: ein fremder Client mit einem benannten Client-Token (Q3). `client` ist die Kennung dieses
 *   Tokens, die Minimap vergibt; den Namen, den der Nutzer ihm gibt, zeigt nur die Oberfläche. Zwei Clients
 *   gleichen Namens bleiben so getrennt, und kein Ereignis trägt den Namen.
 */
import * as v from 'valibot'
import { profileIdSchema } from '../agent-profiles/model'
import type { AbsolutePath, SessionId } from '../brands'

/** Die Kennung eines Minimap-Agenten: die ID seines Agentenprofils (`.minimap/agents/<id>.md`). */
export const agentIdSchema = v.pipe(profileIdSchema, v.brand('AgentId'))
export type AgentId = v.InferOutput<typeof agentIdSchema>

/** Die Kennung eines Client-Tokens; Minimap vergibt sie beim Anlegen (Ticket 15), nie der Client. */
export const clientIdSchema = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(64),
  v.regex(/^[A-Za-z0-9_-]+$/),
  v.brand('ClientId')
)
export type ClientId = v.InferOutput<typeof clientIdSchema>

/** Der Anbieter eines Laufs; mit der Session nennt er den Besitzer einer Interaktionsseite (`claude:<Session>`). */
export type RunProvider = 'claude' | 'codex'

/**
 * Der Lauf, für den Minimap ein Token je Session vergab (agenten-zugriff/25): ein Turn von Claude nativ, ein App
 * Server von Codex oder eine Session im Terminal (`claude --bg`, Codex). Die Operationen eines Laufs gelten nur aus
 * seinem Arbeitsordner.
 */
export interface CallerRun {
  readonly provider: RunProvider
  readonly workdir: AbsolutePath
  readonly runId: string
}

export type Caller =
  | { kind: 'minimap-agent'; agentId: AgentId; sessionId?: SessionId; environment: AbsolutePath; run?: CallerRun }
  | { kind: 'external'; client: ClientId; connection: string; environment: AbsolutePath }

/** Woran ein Zugriff hängt: der Agent oder das Client-Token, nie eine Session. */
export type AccessHolder = { kind: 'agent'; agentId: AgentId } | { kind: 'client'; clientId: ClientId }

export function holderOf(caller: Caller): AccessHolder {
  return caller.kind === 'minimap-agent'
    ? { kind: 'agent', agentId: caller.agentId }
    : { kind: 'client', clientId: caller.client }
}

/** Dieselbe Kennung als Text, `agent:<id>` oder `client:<id>`: Schlüssel im Register und in der Einstellung. */
export function holderKey(holder: AccessHolder): string {
  return holder.kind === 'agent' ? `agent:${holder.agentId}` : `client:${holder.clientId}`
}

const AGENT_PREFIX = 'agent:'
const CLIENT_PREFIX = 'client:'

/** Der Halter zu einem gespeicherten Schlüssel; `undefined`, wenn er keiner ist. */
export function holderFromKey(key: string): AccessHolder | undefined {
  if (key.startsWith(AGENT_PREFIX)) {
    const agentId = v.safeParse(agentIdSchema, key.slice(AGENT_PREFIX.length))
    return agentId.success ? { kind: 'agent', agentId: agentId.output } : undefined
  }
  if (key.startsWith(CLIENT_PREFIX)) {
    const clientId = v.safeParse(clientIdSchema, key.slice(CLIENT_PREFIX.length))
    return clientId.success ? { kind: 'client', clientId: clientId.output } : undefined
  }
  return undefined
}

/** Ein Schlüssel `agent:<id>` oder `client:<id>`, wie er gespeichert steht. */
export const holderKeySchema = v.pipe(
  v.string(),
  v.maxLength(120),
  v.check((key) => holderFromKey(key) !== undefined)
)

/** Derselbe Halter. */
export function sameHolder(a: AccessHolder, b: AccessHolder): boolean {
  return holderKey(a) === holderKey(b)
}
