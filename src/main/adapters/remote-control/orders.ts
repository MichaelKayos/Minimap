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
import { routineOrder } from '../../../shared/remote/routines'
import { remoteAgentOrder } from '../../../shared/remote/agents'
import { remoteGroupOrder } from '../../../shared/remote/groups'
import { attachesFew, ATTACHED_BODY_BYTES } from '../../../shared/remote/images'
import { remoteInboxOrder, type RemoteInboxOrder } from '../../../shared/remote/inbox'
import { remotePageOrder } from '../../../shared/remote/pages'
import { remoteProjectOpen } from '../../../shared/remote/projects'
import { remotePublish } from '../../../shared/remote/publish'
import { bytesOf } from '../../../shared/util/async-iterable'
import type { StartStep } from '../../../shared/remote/start-steps'
import { remoteWorkOrder } from '../../../shared/remote/work'
import { remotePullCheckOrder } from '../../../shared/remote/pull-checks'
import { remoteAssignment } from '../../../shared/remote/agent-sessions'
import { remotePullTicketsOrder } from '../../../shared/remote/pull-tickets'
import { remoteArrangement, remoteHandover } from '../../../shared/remote/pulls'
import { remoteRanking } from '../../../shared/remote/ranking'
import { remoteAnswer } from '../../../shared/remote/question'
import { remoteSeen } from '../../../shared/remote/seen'
import { remoteSight } from '../../../shared/remote/sight'
import { decideAccess, orderCheck, saveGroup } from './checks'
import { decideGrant } from './grants'
import { progressOf, type Outcome, type OrderProgress } from './outcomes'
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
  const chunks: Uint8Array[] = []
  for await (const chunk of bytesOf(request)) chunks.push(chunk)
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

interface Shown {
  progress?: OrderProgress | undefined
  /** Der Schritt, den das Handy schon zeigt; ohne ihn wartet die Antwort nicht auf den nächsten. */
  seen?: StartStep | undefined
}

/** Wie ein Auftrag ausging; 202, solange er noch läuft, mit dem Schritt, wenn es einen gibt. */
async function settle(scope: RequestScope, work: Promise<Outcome>, shown: Shown = {}) {
  const { progress, seen } = shown
  const done = await soon(scope, progress && seen ? Promise.race([work, progress.past(seen)]) : work)
  if (!scope.allowed()) return scope.finish(401)
  if (!done?.value) {
    const latest = progress?.latest()
    return latest ? scope.finish(202, JSON.stringify(latest), 'application/json') : scope.finish(202)
  }
  const { status, data } = done.value
  scope.finish(status, data, data === undefined ? undefined : 'application/json')
}

/** Dieselbe Kennung, derselbe Auftrag: Was schon läuft oder fertig ist, beginnt nicht noch einmal. */
async function askOutcome(input: unknown, scope: RequestScope) {
  const asked = v.safeParse(remoteOutcome, input)
  if (!asked.success) return scope.finish(400)
  const { request, seen, cancel } = asked.output
  const work = scope.outcomes.find(scope.token, request)
  if (!work) return scope.finish(404)
  const progress = scope.outcomes.progressIn(scope.token, request)
  if (cancel) progress?.cancel()
  return settle(scope, work, { progress, seen })
}

/** Ein Auftrag, der das Recht zu starten braucht und länger dauern kann. */
async function begin<T extends object>(
  schema: v.GenericSchema<unknown, T>,
  input: unknown,
  scope: RequestScope,
  work: (order: T, authorized: () => boolean, progress: OrderProgress) => Promise<object>,
  /** Was dieser Auftrag über das Starten hinaus braucht. */
  also: (order: T, scope: RequestScope) => boolean = () => true
) {
  const { allowed, devices, token, finish } = scope
  const order = v.safeParse(schema, input)
  if (!order.success) return finish(400)
  const authorized = () => allowed() && devices.starts(token) && also(order.output, scope)
  if (!authorized()) return finish(403)
  const progress = progressOf()
  const done = work(order.output, authorized, progress).then((value) => ({
    status: 200,
    data: JSON.stringify(value)
  }))
  const request = 'request' in order.output ? order.output.request : undefined
  if (typeof request !== 'string') return settle(scope, done)
  const kept = scope.outcomes.keep(token, request, done, progress)
  const known = scope.outcomes.progressIn(token, request)
  // Den ersten Schritt zeigt das Handy schon von selbst; ein wiederholter Auftrag wartet ab dem, der gerade läuft.
  await settle(scope, kept, { progress: known, seen: known?.latest()?.running ?? 'checking' })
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
  if (!authorized()) {
    await chat.refused(action.output)
    return finish(403)
  }
  received(scope, await chat.act(action.output, authorized))
}

/** Eigene Gruppen; wie bei einem Favoriten ändert sich an den Sessions nichts. */
function orderGroups(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remoteGroupOrder, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, scope.chat.groups.order(order.output, authorized))
}

/** Die Rangfolge in der Konfiguration des Boards (327): dasselbe Recht wie die eigene Ordnung. */
async function rank(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remoteRanking, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, await scope.chat.pulls.rank(order.output, authorized))
}

/** Nur die Ordnung am Rechner ändert sich, kein Pull Request (318). */
async function arrange(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remoteArrangement, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, await scope.chat.pulls.arrange(order.output, authorized))
}

/** Ein eigener Check eines Pull Requests: Er kommt mit einem Commit in den Branch (checks/21). */
async function changeCheck(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remotePullCheckOrder, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, await scope.chat.pulls.changeCheck(order.output, authorized))
}

/** Nur die Akte auf dem Rechner ändert sich, kein Ticket (530). */
async function linkTickets(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remotePullTicketsOrder, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, await scope.chat.pulls.linkTickets(order.output, authorized))
}

/** Bis wohin ein Chat am Handy zu sehen war (294): Dafür genügt die Kopplung. */
async function markRead(input: unknown, scope: RequestScope) {
  const seen = v.safeParse(remoteSeen, input)
  if (!seen.success) return scope.finish(400)
  const kept = await scope.chat.markRead(seen.output)
  if (!scope.allowed()) return scope.finish(401)
  scope.finish(kept ? 204 : 404)
}

/** Die Antwort auf die Frage eines Agenten (431): dasselbe Recht wie eine Freigabe, am Tor noch einmal geprüft. */
async function answerQuestion(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remoteAnswer, input)
  if (!order.success) return scope.finish(400)
  if (!scope.devices.controls(scope.token)) return scope.finish(403)
  const answered = await scope.chat.answer(order.output)
  // Ging das Recht verloren, während sie unterwegs war, fehlt es, nicht die Frage.
  if ('reason' in answered && !scope.devices.controls(scope.token)) return scope.finish(403)
  reply(scope, answered)
}

/** Zu welchem Agenten Sessions gehören (535): dasselbe Recht wie eine eigene Gruppe, am Tor noch einmal geprüft. */
async function assign(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remoteAssignment, input)
  if (!order.success) return scope.finish(400)
  if (!scope.devices.controls(scope.token)) return scope.finish(403)
  const assigned = await scope.chat.assign(order.output)
  if (assigned.reason && !scope.devices.controls(scope.token)) return scope.finish(403)
  reply(scope, assigned)
}

/** Was das Handy gerade zeigt (252): Dafür genügt die Kopplung. */
async function show(input: unknown, scope: RequestScope) {
  const sight = v.safeParse(remoteSight, input)
  if (!sight.success) return scope.finish(400)
  const kept = await scope.chat.show(sight.output)
  if (!scope.allowed()) return scope.finish(401)
  scope.finish(kept ? 204 : 404)
}

/** Ob die Chats eines Projekts Berichte anlegen dürfen: eine Freigabe, wie sie sonst im Chat erteilt wird. */
async function allowPages(input: unknown, scope: RequestScope) {
  const order = v.safeParse(remotePageOrder, input)
  if (!order.success) return scope.finish(400)
  const authorized = () => scope.allowed() && scope.devices.controls(scope.token)
  if (!authorized()) return scope.finish(403)
  reply(scope, await scope.chat.pages.allow(order.output, authorized))
}

/** Eine Nachricht an eine Session. */
async function sendPrompt(input: unknown, scope: RequestScope) {
  const { chat, allowed, finish } = scope
  const parsed = v.safeParse(remoteCommand, input)
  if (!parsed.success || !attachesFew(parsed.output)) return finish(400)
  const { id, prompt, sequence, images, files, mentions, request = randomUUID() } = parsed.output
  const attached = images || files || mentions ? { images, files, mentions } : undefined
  const deliver = async (): Promise<Outcome> => {
    const receipt = await chat.send(id, prompt, sequence, allowed, attached, request)
    return 'value' in receipt ? { status: 204 } : { status: 409, data: JSON.stringify(receipt) }
  }
  await deliverOnce(scope, request, deliver)
}

function deliverOnce(scope: RequestScope, request: string, deliver: () => Promise<Outcome>) {
  const { token, outcomes: kept } = scope
  return settle(scope, kept.find(token, request) ?? kept.keep(token, request, deliver()))
}

const mayStart = ({ devices, token }: RequestScope) => devices.starts(token)
/** Ein Agent bestimmt, was künftige Läufe dürfen: Das braucht beide Rechte. */
const mayChangeAgents = (scope: RequestScope) => mayStart(scope) && scope.devices.controls(scope.token)

/** Eine neue Session. */
function startSession(input: unknown, scope: RequestScope) {
  return begin(remoteStart, input, scope, async (order, authorized, { report, cancelled }) => {
    if (!attachesFew(order)) return { reason: 'changed' }
    const approves = () => order.profile !== 'allow-all' || scope.devices.controls(scope.token)
    let step: StartStep | undefined
    const value = await scope.chat.starts.start(
      order,
      () => authorized() && approves(),
      (progress) => {
        step = progress.running
        report(progress)
      },
      cancelled
    )
    return 'reason' in value && step ? { ...value, step } : value
  })
}

async function orderRoutines(input: unknown, scope: RequestScope) {
  const parsed = v.safeParse(routineOrder, input)
  if (!parsed.success) return scope.finish(400)
  const { request, project, action } = parsed.output
  const order = scope.chat.routines
  if (!mayChangeAgents(scope) || !order) return scope.finish(403)
  if (action.kind === 'list') return reply(scope, await order({ project, action }))
  if (!request) return scope.finish(400)
  await deliverOnce(scope, request, async () => {
    const result = await order({ project, action, request })
    // Nur die Quittung merken. Protokolle gibt es ausschließlich mit aktuellen Rechten.
    return 'rows' in result ? { status: 204 } : { status: 200, data: JSON.stringify(result) }
  })
}

const orderAgents = (input: unknown, scope: RequestScope) =>
  begin(remoteAgentOrder, input, scope, (order, authorized) =>
    scope.chat.agents.order(order, () => authorized() && mayChangeAgents(scope))
  )

/** Anhalten darf, wer starten darf. Eine Pause aufheben löst, was der Nutzer am Rechner anhielt: Das braucht mehr. */
const mayLift = ({ move }: RemoteInboxOrder, { devices, token }: RequestScope) =>
  move.kind !== 'halt' || move.on || devices.controls(token)

type Way = (input: unknown, scope: RequestScope) => Promise<void> | void
const ways: ReadonlyMap<string | undefined, Way> = new Map<string, Way>([
  [remotePaths.action, act],
  [remotePaths.groups, orderGroups],
  [remotePaths.pages, allowPages],
  [remotePaths.arrange, arrange],
  [remotePaths.pullChecks, changeCheck],
  [remotePaths.pullTickets, linkTickets],
  [remotePaths.rank, rank],
  [remotePaths.sight, show],
  [remotePaths.seen, markRead],
  [remotePaths.answer, answerQuestion],
  [remotePaths.assign, assign],
  [remotePaths.outcome, askOutcome],
  [remotePaths.sync, (_input, scope) => syncPulls(scope)],
  [remotePaths.start, startSession],
  [remotePaths.switcher, (input, scope) => begin(remoteProjectOpen, input, scope, scope.chat.projects.open)],
  [remotePaths.publish, (input, scope) => begin(remotePublish, input, scope, scope.chat.ideas.publish)],
  [remotePaths.publishWork, (input, scope) => begin(remoteWorkOrder, input, scope, scope.chat.works.publish)],
  [remotePaths.handover, (input, scope) => begin(remoteHandover, input, scope, scope.chat.pulls.hand)],
  [remotePaths.inbox, (input, scope) => begin(remoteInboxOrder, input, scope, scope.chat.inbox.act, mayLift)],
  [remotePaths.routines, orderRoutines],
  [remotePaths.agents, orderAgents],
  [remotePaths.grants, decideGrant],
  [remotePaths.checks, orderCheck],
  [remotePaths.checkGroups, saveGroup],
  [remotePaths.access, decideAccess],
  [remotePaths.prompt, sendPrompt]
])

export async function post(request: IncomingMessage, scope: RequestScope) {
  const { chat, allowed, finish } = scope
  if (request.headers['content-type'] !== 'application/json') return finish(403)
  // Vor dem Lesen: Ohne das Recht nimmt der Rechner auch keine Anhänge entgegen.
  if (request.url === remotePaths.start && !mayStart(scope)) {
    await chat.refused('start')
    return finish(403)
  }
  if ((request.url === remotePaths.agents || request.url === remotePaths.routines) && !mayChangeAgents(scope))
    return finish(403)
  const input = await body(request)
  if (!allowed()) return finish(401)
  const way = ways.get(request.url)
  return way ? way(input, scope) : finish(404)
}
