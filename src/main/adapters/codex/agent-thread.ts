/**
 * Öffnet den Thread eines Agenten-Turns im App Server (agent-inbox/17), mit der Anmeldung und Konfiguration des Nutzers:
 * prüft das Konto, dass keine Schicht des Projekts gilt, und dass Codex Sandbox und Freigaben so meldet, wie Minimap
 * sie verlangt. Stimmt etwas nicht, beginnt kein Turn.
 */
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import type { TurnFailureReason, TurnInput } from '../../../shared/agent-provider'
import { sessionIdSchema, type SessionId } from '../../../shared/brands'
import type { CodexThreadPolicy } from '../../../shared/cli-calls/codex'
import {
  CODEX_TURN_PROVIDER,
  codexInboxPolicy,
  CODEX_SERVER_START_SECONDS,
  codexTurnServers,
  type CodexTurnServers
} from '../../../shared/cli-calls/codex-turn'
import type { Refused } from '../../../shared/file-problem'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { asObject } from '../../../shared/util/as-object'
import type { Rpc } from './rpc'
import { policyAnswer } from './thread-answer'

type Stop = Refused<TurnFailureReason>

const layers = v.object({
  config: v.unknown(),
  layers: v.array(v.object({ name: v.object({ type: v.string() }), disabledReason: v.nullish(v.string()) }))
})
const threadReply = (policy: CodexThreadPolicy) =>
  v.object({
    ...policyAnswer(policy),
    model: v.string(),
    modelProvider: v.literal(CODEX_TURN_PROVIDER),
    approvalsReviewer: v.literal('user'),
    thread: v.object({ id: sessionIdSchema })
  })
const modelList = v.object({
  data: v.array(
    v.object({ model: v.string(), supportedReasoningEfforts: v.array(v.object({ reasoningEffort: v.string() })) })
  )
})

const REASONS: Partial<Record<NativeReason, TurnFailureReason>> = {
  'rate-limited': 'rate-limited',
  expired: 'signed-out',
  missing: 'session-not-found',
  busy: 'session-busy'
}
/** Der Grund des App Servers als Grund des Turns. */
export const turnReason = (reason: NativeReason): TurnFailureReason => REASONS[reason] ?? 'failed'

const incompatible: Stop = { reason: 'program-incompatible' }

/** Nur die Anmeldung mit ChatGPT gilt; ein API-Schlüssel in der CLI zählt als abgemeldet (Q34). */
async function accountStop(rpc: Rpc): Promise<Stop | undefined> {
  const read = await rpc.call('account/read', { refreshToken: false })
  if ('reason' in read) return { reason: turnReason(read.reason) }
  return asObject(asObject(read.value)['account'])['type'] === 'chatgpt' ? undefined : { reason: 'signed-out' }
}

/**
 * `environments.toml` neben der Anmeldung startet beim Öffnen eines Threads ihr eigenes Programm (gemessen mit
 * 0.175.0). Abschalten ließe es sich nur über die experimentelle Schnittstelle; so beginnt kein Turn.
 */
async function runsForeignProgram(initialized: unknown): Promise<boolean> {
  const home = asObject(initialized)['codexHome']
  if (typeof home !== 'string') return true
  return access(join(home, 'environments.toml')).then(
    () => true,
    () => false
  )
}

/** So nennt Codex 0.175.0 eine Schicht, die Minimap ausdrücklich nicht vertraut; eine bloß unentschiedene heißt anders. */
const UNTRUSTED = 'is marked as untrusted'

/**
 * Die MCP-Server des Nutzers; ein Grund, wenn eine Schicht des Projekts gilt oder nur mangels Entscheidung ausbleibt.
 * Ein neuer Wortlaut in Codex hält den Turn an, statt ein Projekt ungeprüft mitzunehmen.
 */
async function foreignServers(rpc: Rpc, cwd: string): Promise<{ names: string[] } | Stop> {
  const read = await rpc.call('config/read', { cwd, includeLayers: true })
  if ('reason' in read) return { reason: turnReason(read.reason) }
  const parsed = v.safeParse(layers, read.value)
  if (!parsed.success) return incompatible
  if (
    parsed.output.layers.some(
      ({ name, disabledReason }) => name.type === 'project' && !disabledReason?.includes(UNTRUSTED)
    )
  )
    return incompatible
  return { names: Object.keys(asObject(asObject(parsed.output.config)['mcp_servers'])) }
}

/** Ob das Modell den verlangten Aufwand kennt; ohne Eintrag in der Liste entscheidet Codex. */
async function effortStop(rpc: Rpc, model: string, effort: TurnInput['effort']): Promise<Stop | undefined> {
  if (!effort) return undefined
  const read = await rpc.call('model/list', { includeHidden: true })
  const parsed = v.safeParse(modelList, 'value' in read ? read.value : undefined)
  const known = parsed.success ? parsed.output.data.find((item) => item.model === model) : undefined
  if (!known || known.supportedReasoningEfforts.some(({ reasoningEffort }) => reasoningEffort === effort))
    return undefined
  return { reason: 'value-invalid' }
}

/** Das Öffnen wartet auf Minimaps MCP-Server; über deren Frist, damit Codex den Grund selbst nennt. */
const OPEN_MS = (CODEX_SERVER_START_SECONDS + 15) * 1000

export async function openThread(
  rpc: Rpc,
  input: TurnInput,
  own: CodexTurnServers
): Promise<{ threadId: SessionId; folderServer: string | undefined } | Stop> {
  const { cwd, session, model } = input
  const ready = await rpc.call('initialize', {
    clientInfo: { name: 'Minimap', title: 'Minimap', version: '1' },
    capabilities: { experimentalApi: false }
  })
  if ('reason' in ready) return { reason: turnReason(ready.reason) }
  rpc.send({ method: 'initialized' })
  if (await runsForeignProgram(ready.value)) return incompatible
  const signedOut = await accountStop(rpc)
  if (signedOut) return signedOut
  const servers = await foreignServers(rpc, cwd)
  if ('reason' in servers) return servers
  const { config, folder: folderServer } = codexTurnServers(servers.names, own)
  const { thread: policy } = codexInboxPolicy(input.capabilityProfile, cwd)
  const params = {
    cwd,
    ...policy,
    approvalsReviewer: 'user',
    modelProvider: CODEX_TURN_PROVIDER,
    config,
    ...(model && { model })
  }
  const opened = await (session.kind === 'new'
    ? rpc.call('thread/start', params, false, OPEN_MS)
    : rpc.call('thread/resume', { ...params, threadId: session.id, excludeTurns: true }, false, OPEN_MS))
  // Codex antwortete, nennt aber keinen bekannten Grund: Sein Wortlaut für einen verlorenen Thread kann sich ändern. Ein
  // neuer Thread ist dann höchstens ein vergeblicher Versuch; ohne ihn bliebe das Gespräch für immer stehen.
  if ('reason' in opened && opened.reason === 'failed' && session.kind === 'resume')
    return { reason: 'session-not-found' }
  if ('reason' in opened) return { reason: turnReason(opened.reason) }
  const reply = v.safeParse(threadReply(policy), opened.value)
  if (!reply.success) return incompatible
  const { thread } = reply.output
  if (session.kind === 'resume' && thread.id !== session.id) return incompatible
  // Das Öffnen des Threads darf am Vertrauen nichts geändert haben.
  const after = await foreignServers(rpc, cwd)
  if ('reason' in after) return after
  return (await effortStop(rpc, reply.output.model, input.effort)) ?? { threadId: thread.id, folderServer }
}
