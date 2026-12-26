/** Die Aufträge vom Handy: Nachrichten, Antworten, Starts und Übergaben. Jeder prüft das Recht des Geräts selbst. */
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import * as v from 'valibot'
import {
  remoteAction,
  remoteCommand,
  remoteOutcome,
  remotePaths,
  remoteStart,
  type RemoteAction,
  type RemoteReceipt
} from '../../../shared/remote'
import { remoteAgentOrder } from '../../../shared/remote/agents'
import { attachesFew, ATTACHED_BODY_BYTES } from '../../../shared/remote/images'
import { remoteInboxOrder } from '../../../shared/remote/inbox'
import { remoteProjectOpen } from '../../../shared/remote/projects'
import { remotePublish } from '../../../shared/remote/publish'
import { remoteHandover } from '../../../shared/remote/pulls'
import { withoutRequest } from './device-rights'
import type { Outcome } from './outcomes'
import { mayInterrupt, reply, soon, type RequestScope } from './scope'

/** Größer als ein Text sind nur Nachrichten, die Bilder und Dateien tragen können. */
const BODY_BYTES = 32_768
const attaching: readonly (string | undefined)[] = [remotePaths.prompt, remotePaths.start]
/** Der Prompt eines Agenten hat bis zu 64 KiB; als JSON kann er doppelt so lang werden. */
const AGENT_BODY_BYTES = 160_000

function mostFor(url: string | undefined): number {
  if (url === remotePaths.agents) return AGENT_BODY_BYTES
  return attaching.includes(url) ? ATTACHED_BODY_BYTES : BODY_BYTES
}

async function body(request: IncomingMessage) {
  const most = mostFor(request.url)
  const size = Number(request.headers['content-length'])
  if (!Number.isInteger(size) || size <= 0 || size > most) return
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk)
  const parsed = v.safeParse(v.pipe(v.string(), v.parseJson()), Buffer.concat(chunks).toString())
  return parsed.success ? parsed.output : undefined
}

/** Gleicht das Backlog sofort ab. Es ändert auf GitHub nichts, darum genügt wie beim Lesen die Kopplung. */
async function syncPulls(scope: RequestScope) {
  const { pulls } = scope.chat
  if (!pulls.available()) return scope.finish(404)
  const done = await soon(scope, pulls.sync())
  if (!done && scope.allowed()) return scope.finish(202)
  reply(scope, done?.value)
}

/** Wie ein Auftrag ausging; 202, solange er noch läuft. */
async function settle(scope: RequestScope, work: Promise<Outcome>) {
  const done = await soon(scope, work)
  if (!scope.allowed()) return scope.finish(401)
  if (!done) return scope.finish(202)
  const { status, data } = done.value
  scope.finish(status, data, data === undefined ? undefined : 'application/json')
}

/** Dieselbe Kennung, derselbe Auftrag: Was schon läuft oder fertig ist, beginnt nicht noch einmal. */
async function askOutcome(input: unknown, scope: RequestScope) {
  const asked = v.safeParse(remoteOutcome, input)
  if (!asked.success) return scope.finish(400)
  const work = scope.outcomes.find(scope.token, asked.output.request)
  return work ? settle(scope, work) : scope.finish(404)
}

/** Ein Auftrag, der das Recht zu starten braucht und länger dauern kann. */
async function begin<T extends object>(
  schema: v.GenericSchema<unknown, T>,
  input: unknown,
  scope: RequestScope,
  work: (order: T, authorized: () => boolean) => Promise<object>
) {
  const { allowed, devices, token, finish } = scope
  const order = v.safeParse(schema, input)
  if (!order.success) return finish(400)
  const authorized = () => allowed() && devices.starts(token)
  if (!authorized()) return finish(403)
  const done = work(order.output, authorized).then((value) => ({ status: 200, data: JSON.stringify(value) }))
  const request = 'request' in order.output ? order.output.request : undefined
  await settle(scope, typeof request !== 'string' ? done : scope.outcomes.keep(token, request, done))
}

/** Angenommen, oder der Grund, warum nicht. */
function received({ finish }: RequestScope, receipt: RemoteReceipt) {
  if ('value' in receipt) return finish(204)
  finish(409, JSON.stringify(receipt), 'application/json')
}

/** Was eine eigene Nachricht betrifft, darf jedes gekoppelte Gerät, das sie auch schicken darf. */
function mayAct(decision: RemoteAction['decision'], scope: RequestScope): boolean {
  if (decision === 'withdraw' || decision === 'go-on') return true
  return decision === 'interrupt' ? mayInterrupt(scope) : scope.devices.controls(scope.token)
}

async function act(input: unknown, scope: RequestScope) {
  const { allowed, chat, finish } = scope
  const action = v.safeParse(remoteAction, input)
  if (!action.success) return finish(400)
  const { decision } = action.output
  const authorized = () => allowed() && mayAct(decision, scope)
  if (!authorized()) return finish(403)
  received(scope, await chat.act(action.output, authorized))
}

export async function post(request: IncomingMessage, scope: RequestScope) {
  const { chat, allowed, finish } = scope
  if (request.headers['content-type'] !== 'application/json') return finish(403)
  // Vor dem Lesen: Ohne das Recht nimmt der Rechner auch keine Anhänge entgegen.
  const mayStart = () => scope.devices.starts(scope.token)
  const mayChangeAgents = () => mayStart() && scope.devices.controls(scope.token)
  if (request.url === remotePaths.start && !mayStart()) return finish(403)
  if (request.url === remotePaths.agents && !mayChangeAgents()) return finish(403)
  const input = await body(request)
  if (!allowed()) return finish(401)
  if (request.url === remotePaths.action) return act(input, scope)
  if (request.url === remotePaths.outcome) return askOutcome(input, scope)
  if (request.url === remotePaths.sync) return syncPulls(scope)
  if (request.url === remotePaths.start)
    return begin(remoteStart, input, scope, async (order, authorized) => {
      if (!attachesFew(order)) return { reason: 'changed' }
      const approves = () => order.profile !== 'allow-all' || scope.devices.controls(scope.token)
      const started = await chat.starts.start(order, () => authorized() && approves())
      return 'row' in started && !scope.devices.controls(scope.token)
        ? { ...started, row: withoutRequest(started.row) }
        : started
    })
  if (request.url === remotePaths.switcher) return begin(remoteProjectOpen, input, scope, chat.projects.open)
  if (request.url === remotePaths.publish) return begin(remotePublish, input, scope, chat.ideas.publish)
  if (request.url === remotePaths.handover) return begin(remoteHandover, input, scope, chat.pulls.hand)
  if (request.url === remotePaths.inbox) return begin(remoteInboxOrder, input, scope, chat.inbox.act)
  // Bestimmt, was künftige Läufe dürfen: Das braucht beide Rechte.
  if (request.url === remotePaths.agents)
    return begin(remoteAgentOrder, input, scope, (order, authorized) =>
      chat.agents.order(order, () => authorized() && mayChangeAgents())
    )
  return request.url === remotePaths.prompt ? sendPrompt(input, scope) : finish(404)
}

/** Eine Nachricht an eine Session. */
async function sendPrompt(input: unknown, scope: RequestScope) {
  const { chat, allowed, finish, token, outcomes: kept } = scope
  const parsed = v.safeParse(remoteCommand, input)
  if (!parsed.success || !attachesFew(parsed.output)) return finish(400)
  const { id, prompt, sequence, images, files, request = randomUUID() } = parsed.output
  const mayStart = () => scope.devices.starts(scope.token)
  const attached = images || files ? { images, files } : undefined
  const deliver = async (): Promise<Outcome> => {
    const receipt = await chat.send(id, prompt, sequence, allowed, mayStart, attached)
    return 'value' in receipt ? { status: 204 } : { status: 409, data: JSON.stringify(receipt) }
  }
  await settle(scope, kept.find(token, request) ?? kept.keep(token, request, deliver()))
}
