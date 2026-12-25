/**
 * Vertrag der Agenten-Verwaltung (agents-actors-and-personas/71): die Minimap-Agenten der Umgebung des Fensters mit
 * Status als Wort und dem „Warum?“ zum letzten Beschluss ihres Mini-Brains. Geschrieben wird ihnen über den Composer
 * der Inbox, nicht hier; `stop` bricht einen Gedanken ab. Jede Änderung kommt über `changed` mit dem neuen Stand.
 *
 * Die Wörter (Status, Prädikate, Schritte) stehen hier, weil Oberfläche und Agenten-Modul sie teilen, die Oberfläche
 * `src/shared/agents/` aber nicht importiert.
 */
import * as v from 'valibot'
import { turnFailureReasonSchema } from '../agent-provider'
import { profileIdSchema } from '../agent-profiles/model'
import { event, none, request } from './define'

/**
 * Der Status eines Agenten. `brain-failed` und `delivery-failed` tragen einen Grund (E152), bis ein Gedanke bzw. eine
 * Antwort wieder gelingt; `inactive`: aus Projektdateien und auf diesem Rechner nicht für diesen Stand aktiviert (Z5);
 * `halted`: Die Inbox hält ihn an, warum, sagt `AgentHalt`.
 */
const AGENT_STATUSES = [
  'waiting',
  'thinking',
  'brain-failed',
  'delivery-failed',
  'behavior-invalid',
  'inactive',
  'halted',
  'journal-unavailable'
] as const
export type AgentStatus = (typeof AGENT_STATUSES)[number]

/**
 * Warum die Inbox den Agenten anhält, ohne dass der Nutzer pausierte (AGENT-25), eine geschlossene Menge.
 * `delivery-journal-unavailable`: Das Journal der Zustellung ließ sich nicht öffnen, oder eine Zeile ging nicht hinein;
 * bis zum Neustart der App startet dann auch die Zustellung nichts. `delivery-waiting`: Der Ordner ist nur gerade
 * gesperrt, etwa während eines Commits (AGENT-35); die Zustellung versucht es von selbst erneut.
 */
const agentHaltSchema = v.picklist(['delivery-journal-unavailable', 'delivery-waiting'])
export type AgentHalt = v.InferOutput<typeof agentHaltSchema>

/** Warum ein Gedanke oder eine Zustellung scheiterte: die Gründe der Turns und die zwei der Laufzeit. */
export const agentFaultSchema = v.union([
  turnFailureReasonSchema,
  // Die App endete, während der Gedanke lief; der Chat nahm die Antwort nicht an.
  v.picklist(['interrupted', 'chat-archived', 'chat-missing', 'answer-unconfirmed'])
])
export type AgentFault = v.InferOutput<typeof agentFaultSchema>

/** Die Prädikate des Knotens `fact`: eine geschlossene Liste, keine Ausdrücke. */
export const AGENT_PREDICATES = [
  'message-received',
  'message-unanswered',
  'brain-connected',
  'thought-ended',
  'thought-succeeded'
] as const
export type AgentPredicate = (typeof AGENT_PREDICATES)[number]

/** Ein Schritt eines Takts: eine Bedingung mit ihrem Ausgang oder ein Knoten, der etwas tut. */
export const agentStepSchema = v.variant('kind', [
  v.object({ kind: v.literal('fact'), predicate: v.picklist(AGENT_PREDICATES), holds: v.boolean() }),
  v.object({
    kind: v.literal('action'),
    action: v.picklist(['read', 'reply', 'think', 'wait']),
    status: v.picklist(['success', 'failure', 'running'])
  })
])
export type AgentStep = v.InferOutput<typeof agentStepSchema>

const workId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(400))
/** Ein Gedanke, wie der Chat ihn kennt: die Nachricht, über die der Agent nachdenkt. */
const thoughtRefSchema = v.object({ agent: profileIdSchema, chat: workId, message: workId })
export type AgentThoughtRef = v.InferOutput<typeof thoughtRefSchema>

/** Höchstens so viele Einträge trägt ein Stand (`agentWork` in `src/shared/agents/overview.ts`). */
export const MAX_AGENT_WORK = 1_000
/** Der Stand einer Nachricht an den Agenten, mit den Wörtern einer Zustellung (`DeliveryStatus`). */
const agentWorkSchema = v.object({
  chat: workId,
  message: workId,
  state: v.picklist(['queued', 'running', 'failed', 'canceled']),
  /** Nur bei `failed`, wenn der Grund bekannt ist. */
  fault: v.optional(agentFaultSchema)
})
export type AgentWork = v.InferOutput<typeof agentWorkSchema>

const agentOverviewSchema = v.object({
  id: profileIdSchema,
  name: v.pipe(v.string(), v.maxLength(1_000)),
  status: v.picklist(AGENT_STATUSES),
  /** Nur bei `brain-failed` und `delivery-failed`. */
  fault: v.optional(agentFaultSchema),
  /** Immer bei `halted`, dazu neben `thinking`: Der laufende Gedanke geht zu Ende, alles andere wartet. */
  halted: v.optional(agentHaltSchema),
  /** Kann der Agent gerade denken (Anbieter angemeldet und in dieser Umgebung erlaubt)? */
  brain: v.boolean(),
  /** Der letzte Beschluss: wann, und welche Schritte des Baums zu ihm führten. */
  why: v.optional(v.object({ at: v.number(), steps: v.pipe(v.array(agentStepSchema), v.maxLength(200)) })),
  /** Der Stand je Nachricht, Offenes zuerst; Beantwortetes fehlt. */
  work: v.optional(v.pipe(v.array(agentWorkSchema), v.maxLength(MAX_AGENT_WORK)))
})
export type AgentOverview = v.InferOutput<typeof agentOverviewSchema>

const agentOverviewsSchema = v.pipe(v.array(agentOverviewSchema), v.maxLength(1_000))

export const minimapAgents = {
  /** Die Agenten der Umgebung dieses Fensters; ohne Umgebung oder ohne Inbox keine. */
  list: request('minimap-agents.list', { in: none, out: agentOverviewsSchema, reads: true }),
  /** Bricht genau diesen Gedanken ab; die Nachricht bleibt im Chat, wartende kommen danach an die Reihe. */
  stop: request('minimap-agents.stop', {
    in: thoughtRefSchema,
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.literal('not-running') })])
  }),
  changed: event('minimap-agents.changed', agentOverviewsSchema, { role: 'state' })
}
