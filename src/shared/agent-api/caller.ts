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
 * - `owner`: der Nutzer selbst an einem Fenster von Minimap (agenten-zugriff/43, E86), gebunden an die Umgebung dieses
 *   Fensters. Er hat kein Token und keinen Halter: Das Register der Zugriffe kennt ihn nicht, und für ihn entsteht nie
 *   eine Anfrage. Nur die Route eines Fensters erzeugt ihn (`src/main/ipc/routes/agent-operations.ts`).
 *   Auf der Startseite hat er keine Umgebung (E217). `window` ist die Verbindung seines Fensters: Daran trennt ein Dienst,
 *   was er für zwei Fenster hält (workflow-board/84); über den Zugriff sagt sie nichts.
 * - `plugin`: eine Erweiterung (agenten-zugriff/48, E161): ein Nutzer-Plugin immer, eine Kern-Erweiterung nur für Arbeit
 *   ohne Anfrage. `id` nennt die Instanz: `<id>`, aus einem Ordner `<id>.<scope>`, denn zwei Ordner können gleichnamige
 *   Erweiterungen mit verschiedenen Rechten haben. Sie hat keinen Halter; was sie rufen darf, nennt ihr Feld `calls`. Die Umgebung nennt jeder Aufruf
 *   selbst, für das ganze Profil keine. Nur das Tor erzeugt sie (`forExtension` in `src/main/agent-api/gate.ts`).
 */
import * as v from 'valibot'
import { profileIdSchema } from '../agent-profiles/model'
import type { AbsolutePath, ConnectionId, SessionId } from '../brands'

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

/** Die Kopplung gilt dem Profil. Nur das Tor bestimmt das Ziel aus der Kennung im einzelnen Aufruf. */
export interface DeviceCaller {
  kind: 'device'
  id: string
  control: boolean
  start: boolean
  environment?: AbsolutePath | undefined
}

export const starterIds = ['autopilot', 'workflow', 'automation', 'inbox'] as const
export type StarterId = (typeof starterIds)[number]
/** Interne Identität ohne Token, Erteilung oder Weiterruf. */
export interface StarterCaller {
  kind: 'starter'
  id: StarterId
  environment: AbsolutePath
}

export type Caller =
  | StarterCaller
  | DeviceCaller
  | { kind: 'minimap-agent'; agentId: AgentId; sessionId?: SessionId; environment: AbsolutePath; run?: CallerRun }
  | { kind: 'external'; client: ClientId; connection: string; environment: AbsolutePath }
  | { kind: 'owner'; environment?: AbsolutePath | undefined; window?: ConnectionId | undefined }
  | { kind: 'plugin'; id: string; environment?: AbsolutePath | undefined }

/** Der Nutzer an einem Fenster; er hat keinen Halter. */
export type Owner = Extract<Caller, { kind: 'owner' }>

/** Eine Erweiterung, die für sich selbst ruft; sie hat keinen Halter. */
export type PluginCaller = Extract<Caller, { kind: 'plugin' }>

/** Ein Aufrufer, der eine Umgebung hat; nur solche erreichen eine Operation, die nicht für das ganze Profil gilt. */
export type CallerInEnvironment = Caller & { environment: AbsolutePath }

/** Ein Aufrufer mit Halter im Register: ein Agent oder ein Client, erkannt an einem Token. */
export type HeldCaller = Extract<Caller, { kind: 'minimap-agent' | 'external' }>

/**
 * Ist es der Nutzer an einem Fenster? Auch für Fragen, die weitere Arten kennen (`ports/data-folder.ts`). Der Vergleich
 * steht nur hier und am Tor (`tests/lint/besitzer-nur-aus-dem-fenster.test.ts`).
 */
export const isOwner = ({ kind }: { readonly kind: string }): boolean => kind === 'owner'

/** Hat der Aufrufer einen Halter? Nur dann gibt es für ihn Zugriffe, Anfragen und einen Namen. */
export const hasHolder = (caller: Caller): caller is HeldCaller =>
  caller.kind === 'minimap-agent' || caller.kind === 'external'

/** Woran ein Zugriff hängt: der Agent oder das Client-Token, nie eine Session. */
export type AccessHolder = { kind: 'agent'; agentId: AgentId } | { kind: 'client'; clientId: ClientId }

export function holderOf(caller: HeldCaller): AccessHolder {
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
