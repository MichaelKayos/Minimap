/** Die lesenden Wege vom Handy: Sessions, Angebote, Pull Requests und der Strom der Änderungen. */
import type { ServerResponse } from 'node:http'
import * as v from 'valibot'
import { idIn, remoteHeaders, remoteItems, remotePaths, type RemoteView } from '../../../shared/remote'
import type { RemoteChat } from '../../ports/remote-control'
import { asking, withoutRequest } from './device-rights'
import { mayInterrupt, reply, soon, type RequestScope } from './scope'
import { stream } from './stream'

/** Ob es den Bereich Pull Requests gibt: nur, solange eine Erweiterung sie anbietet. */
const hasPulls = ({ pulls }: RemoteChat) => pulls.available()
/** Ebenso Inbox und Agenten. */
const hasInbox = ({ inbox }: RemoteChat) => inbox.available()

function changes(response: ServerResponse, id: string, { devices, token, finish, chat, allowed }: RequestScope) {
  if (id && !v.is(v.pipe(v.string(), v.uuid()), id)) return finish(400)
  response.setHeader(remoteHeaders.device, devices.label(token) ?? '')
  // Die Rechte des Geräts für die Anzeige. Ändern sie sich, endet der Strom und das Handy verbindet sich neu.
  const control = devices.controls(token)
  const start = devices.starts(token)
  response.setHeader(remoteHeaders.control, String(control))
  response.setHeader(remoteHeaders.start, String(start))
  const pulls = hasPulls(chat)
  response.setHeader(remoteHeaders.pulls, String(pulls))
  const inbox = hasInbox(chat)
  response.setHeader(remoteHeaders.inbox, String(inbox))
  const same = () => hasPulls(chat) === pulls && hasInbox(chat) === inbox
  const unchanged = () => devices.controls(token) === control && devices.starts(token) === start && same()
  return stream(response, chat, id, { allowed: () => allowed() && unchanged(), onChange: devices.onChange })
}

/** Die Session, wie dieses Gerät sie sehen darf. */
function shownTo(scope: RequestScope, view: RemoteView): RemoteView {
  const { devices, token } = scope
  const control = devices.controls(token)
  const shown: RemoteView = { ...view, control }
  if (!control) {
    delete shown.requests
    delete shown.allowsAll
  }
  if (!mayInterrupt(scope)) delete shown.runId
  if (!devices.starts(token)) {
    delete shown.continueIn
    if (shown.restarts) shown.writable = false
  }
  return shown
}

async function readSession(id: string, scope: RequestScope) {
  const view = await scope.chat.read(id)
  reply(scope, view && shownTo(scope, view))
}

/** Die offenen Projekte oder das Angebot von `project` für eine neue Session: nur mit dem Recht dazu. */
async function readStarts(scope: RequestScope, project?: string) {
  const { chat, allowed, devices, token, finish } = scope
  const { starts } = chat
  if (!devices.starts(token)) return finish(403)
  if (project === undefined) return reply(scope, starts.projects())
  const offer = await soon(scope, starts.offer(project))
  if (!allowed()) return finish(401)
  if (!devices.starts(token)) return finish(403)
  if (!offer) return finish(202)
  reply(scope, offer.value && (devices.controls(token) ? offer.value : asking(offer.value)))
}

/** Die Projekte zur Wahl; die geschlossenen erfährt nur, wer sie auch öffnen darf. */
function readProjects(scope: RequestScope) {
  const known = scope.chat.projects.list()
  reply(scope, scope.devices.starts(scope.token) ? known : known.filter(({ closed }) => !closed))
}

/** Wohin der Draft-PR einer Idee ginge: nur mit dem Recht zu starten. */
async function readPlace(id: string, scope: RequestScope) {
  const { chat, allowed, devices, token, finish } = scope
  if (!devices.starts(token)) return finish(403)
  const place = await soon(scope, chat.ideas.place(id))
  if (!place && allowed()) return finish(202)
  reply(scope, place?.value)
}

/** Die Liste der Sessions; was eine gerade fragt, erfährt nur, wer antworten darf. */
async function listSessions(scope: RequestScope) {
  const rows = await scope.chat.list()
  reply(scope, scope.devices.controls(scope.token) ? rows : rows.map(withoutRequest))
}

/** Die laufenden Sessions eines Pull Requests; ob dort eine beginnen kann, erfährt nur, wer starten darf. */
async function readPullSessions(id: string, scope: RequestScope) {
  const { devices, token, chat } = scope
  const { pulls } = chat
  if (!pulls.available()) return scope.finish(404)
  const answer = await soon(scope, pulls.sessions(id))
  if (!answer && scope.allowed()) return scope.finish(202)
  const shown = answer?.value && pulls.available() ? { ...answer.value } : undefined
  if (shown && !devices.starts(token)) delete shown.startIn
  reply(scope, shown)
}

/** Liest, was eine Erweiterung anbietet; ohne sie, auch wenn sie während des Lesens ausging, gibt es die Adresse nicht. */
async function readOffered(scope: RequestScope, offer: { available(): boolean }, work: () => Promise<unknown>) {
  if (!offer.available()) return scope.finish(404)
  const answer = await soon(scope, work())
  if (!answer && scope.allowed()) return scope.finish(202)
  reply(scope, offer.available() ? answer?.value : undefined)
}

/** `rest`: Projekt und Agent, wie `agentPath` sie schreibt. */
async function readAgent(rest: string, scope: RequestScope) {
  const [, project, id] = rest.match(/^([0-9a-f-]{36})\/([a-z0-9-]{1,100})$/) ?? []
  if (!project || !id) return scope.finish(400)
  const { agents } = scope.chat
  return readOffered(scope, agents, () => agents.read(project, id))
}

/** `rest`: Session und Eintrag, wie `historyPath` sie schreibt; gelesen wird, was davor steht. */
async function readEarlier(rest: string, scope: RequestScope) {
  const [, id, before] = rest.match(/^([0-9a-f-]{36})\/(\d{1,9})$/) ?? []
  if (!id || !before) return scope.finish(400)
  reply(scope, await scope.chat.earlier(id, Number(before)))
}

async function readItem(url: string, response: ServerResponse, scope: RequestScope) {
  const { events, chat, history, offer, place: target, pull, pullSessions, inboxChat, agent } = remoteItems
  const topic = idIn(events, url)
  if (topic !== undefined) return changes(response, topic, scope)
  const session = idIn(chat, url)
  if (session !== undefined) return readSession(session, scope)
  const place = idIn(history, url)
  if (place !== undefined) return readEarlier(place, scope)
  const project = idIn(offer, url)
  if (project !== undefined) return readStarts(scope, project)
  const idea = idIn(target, url)
  if (idea !== undefined) return readPlace(idea, scope)
  const ofPull = idIn(pullSessions, url)
  if (ofPull !== undefined) return readPullSessions(ofPull, scope)
  const thread = idIn(inboxChat, url)
  if (thread !== undefined) return readOffered(scope, scope.chat.inbox, () => scope.chat.inbox.read(thread))
  const profile = idIn(agent, url)
  if (profile !== undefined) return readAgent(profile, scope)
  const id = idIn(pull, url)
  return id === undefined ? scope.finish(404) : readOffered(scope, scope.chat.pulls, () => scope.chat.pulls.read(id))
}

export async function read(url: string, response: ServerResponse, scope: RequestScope) {
  if (url === remotePaths.sessions) return listSessions(scope)
  if (url === remotePaths.projects) return readStarts(scope)
  if (url === remotePaths.switcher) return readProjects(scope)
  // Lesen darf das jedes gekoppelte Gerät, wie die Sessions.
  const { pulls, inbox, agents } = scope.chat
  if (url === remotePaths.pulls) return readOffered(scope, pulls, pulls.list)
  if (url === remotePaths.waiting) return readOffered(scope, pulls, pulls.waiting)
  if (url === remotePaths.inbox) return readOffered(scope, inbox, inbox.list)
  if (url === remotePaths.agents) return readOffered(scope, agents, agents.list)
  return readItem(url, response, scope)
}
