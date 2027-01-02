/** Die lesenden Wege vom Handy: Sessions, Angebote, Pull Requests und der Strom der Änderungen. */
import type { ServerResponse } from 'node:http'
import * as v from 'valibot'
import { idIn, remoteItems, remotePaths, type RemoteView } from '../../../shared/remote'
import { inboxSearchPath } from '../../../shared/remote/inbox'
import { remoteHeaders } from '../../../shared/remote/headers'
import { MAX_FIND } from '../../../shared/remote/mentions'
import { linkRef } from '../../../shared/sessions/chat-links'
import type { RemoteChat } from '../../ports/remote-control'
import { viewFor } from '../../../shared/remote/device-rights'
import { leave, pickUp, reply, soon, type RequestScope } from './scope'
import { stream } from './stream'
import { readAccess } from './checks'
import { readGrants } from './grants'

/** Ob es den Bereich Pull Requests gibt: nur, solange eine Erweiterung sie anbietet. */
const hasPulls = ({ pulls }: RemoteChat) => pulls.available()
/** Ebenso Inbox und Agenten. */
const hasInbox = ({ inbox }: RemoteChat) => inbox.available()

function changes(
  response: ServerResponse,
  id: string,
  { devices, token, finish, chat, allowed, version }: RequestScope
) {
  if (id && !v.is(v.pipe(v.string(), v.uuid()), id)) return finish(400)
  response.setHeader(remoteHeaders.page, version)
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
  return viewFor(view, { control: devices.controls(token), start: devices.starts(token) })
}

function readSession(id: string, scope: RequestScope) {
  return readLater(scope, async () => {
    const view = await scope.chat.read(id)
    return () => view && shownTo(scope, view)
  })
}

/** Die offenen Projekte oder das Angebot von `project` für eine neue Session: nur mit dem Recht dazu. */
async function readStarts(scope: RequestScope, project?: string) {
  const { chat, allowed, devices, token, finish } = scope
  const { starts } = chat
  if (project === undefined) return readSlowly(scope, starts.projects)
  if (!devices.starts(token)) return finish(403)
  const offer = await soon(scope, starts.offer(project))
  if (!allowed()) return finish(401)
  if (!devices.starts(token)) return finish(403)
  if (!offer) return finish(202)
  reply(scope, offer.value)
}

/** Die Projekte zur Wahl; die geschlossenen erfährt nur, wer sie auch öffnen darf. */
function readProjects(scope: RequestScope) {
  const known = scope.chat.projects.list()
  reply(scope, scope.devices.starts(scope.token) ? known : known.filter(({ closed }) => !closed))
}

/** Was lange dauern kann: Mit 202 fragt das Handy noch einmal und bekommt dann, was inzwischen gelesen ist. */
async function readLater(scope: RequestScope, begin: () => Promise<() => unknown>) {
  const asked = scope.asked()
  const reading = pickUp(scope, asked) ?? { open: scope.open(), work: begin() }
  const answer = await soon(scope, reading.work)
  if (!scope.allowed()) return scope.finish(401)
  // Ein Recht kam oder ging, während gelesen wurde: Das Gelesene gilt nicht mehr, das Handy fragt gleich neu.
  if (scope.asked() !== asked) return scope.finish(202)
  if (answer) return reply(scope, answer.value())
  leave(scope, asked, reading)
  scope.finish(202)
}

const readSlowly = (scope: RequestScope, read: () => unknown) =>
  readLater(scope, async () => {
    const value = await read()
    return () => value
  })

/** Was zu einem Draft-PR vorab zu wissen ist: nur mit dem Recht zu starten. */
async function readAhead(scope: RequestScope, work: () => Promise<unknown>) {
  const { devices, token, finish } = scope
  return devices.starts(token) ? readSlowly(scope, work) : finish(403)
}

/** Die Liste der Sessions; was eine gerade fragt, nennt das Tor nur dem, der antworten darf. */
const listSessions = (scope: RequestScope) => readSlowly(scope, scope.chat.list)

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
  return readLater(scope, async () => {
    const value = await work()
    return () => (offer.available() ? value : undefined)
  })
}

/** `rest`: ab welcher Stelle. */
function readPast(rest: string, scope: RequestScope) {
  if (!/^\d{1,9}$/.test(rest)) return scope.finish(400)
  const { pulls } = scope.chat
  return readOffered(scope, pulls, () => pulls.past(Number(rest)))
}

/** `rest`: Projekt und Agent, wie `agentPath` sie schreibt. */
async function readAgent(rest: string, scope: RequestScope) {
  const [, project, id] = rest.match(/^([0-9a-f-]{36})\/([a-z0-9-]{1,100})$/) ?? []
  if (!project || !id) return scope.finish(400)
  const { agents } = scope.chat
  return readOffered(scope, agents, () => agents.read(project, id))
}

/** `rest`: Projekt und Check, wie `checkContentPath` sie schreibt; den Inhalt sieht nur, wer ihn auch freigeben darf. */
async function readCheckContent(rest: string, scope: RequestScope) {
  const [, project, id, pull] = rest.match(/^([0-9a-f-]{36})\/([^/]{1,600})(?:\/([0-9a-f-]{36}))?$/) ?? []
  const name = decoded(id ?? '')
  if (!project || !name) return scope.finish(400)
  const { devices, token, chat } = scope
  if (!devices.controls(token)) return scope.finish(403)
  return readLater(scope, async () => {
    const content = await chat.checks.content(project, name, pull)
    return () => (devices.controls(token) ? content : { reason: 'gone' })
  })
}

/** `rest`: Projekt, Commit und Check, wie `checkDocumentPath` sie schreibt. */
async function readCheckDocument(rest: string, scope: RequestScope) {
  const [, project, commit, id, pull] =
    rest.match(/^([0-9a-f-]{36})\/([0-9a-f]{40,64})\/([^/]{1,600})(?:\/([0-9a-f-]{36}))?$/) ?? []
  const name = decoded(id ?? '')
  if (!project || !commit || !name) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.checks.document({ project, commit, name, pull }))
}

/** `rest`: Projekt und Pull Request, wie `pullChecksPath` sie schreibt. */
async function readPullChecks(rest: string, scope: RequestScope) {
  const [, project, pull] = rest.match(/^([0-9a-f-]{36})\/([0-9a-f-]{36})$/) ?? []
  if (!project || !pull) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.checks.ofPull(project, pull))
}

/** `rest`: Session und Eintrag, wie `historyPath` sie schreibt; gelesen wird, was davor steht. */
async function readEarlier(rest: string, scope: RequestScope) {
  const [, id, before] = rest.match(/^([0-9a-f-]{36})\/(\d{1,9})$/) ?? []
  if (!id || !before) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.earlier(id, Number(before)))
}

/** `rest`: Session, Auftrag und Nummer, wie `imagePath` sie schreibt. */
async function readImage(rest: string, scope: RequestScope) {
  const [, id, turn, index] = rest.match(/^([0-9a-f-]{36})\/([\w-]{1,100})\/(\d)$/) ?? []
  if (!id || !turn || !index) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.image(id, turn, Number(index)))
}

/**
 * `rest`: worin und was, wie `findPath` es schreibt. Dateinamen und Tickets eines Projekts erfährt nur, wer damit dort auch
 * etwas tun darf: am Chat mit dem Recht zu antworten, sonst mit dem zu starten.
 */
async function readFound(rest: string, scope: RequestScope) {
  const [, kind, id, query = ''] = rest.match(/^(session|project)\/([0-9a-f-]{36})\/([^/]{0,1800})$/) ?? []
  const text = decoded(query)
  if (!id || text.length > MAX_FIND) return scope.finish(400)
  const { devices, token, chat } = scope
  const permitted = () => (kind === 'session' ? devices.controls(token) : devices.starts(token))
  if (!permitted()) return scope.finish(403)
  const answer = await soon(scope, chat.find(kind === 'session' ? { session: id } : { project: id }, text))
  if (!answer && scope.allowed()) return scope.finish(202)
  return permitted() ? reply(scope, answer?.value) : scope.finish(403)
}

/** `rest`: Seite und Ticket, wie `pageTicketPath` sie schreibt. */
async function readTicket(rest: string, scope: RequestScope) {
  const [, page, ticket] = rest.match(/^([\w-]{1,100})\/([a-z0-9][a-z0-9-]*\/\d{1,5})$/) ?? []
  if (!page || !ticket) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.pages.ticket(page, ticket))
}

/** `rest`: Pull Request und Pfad, wie `pullTicketPath` sie schreibt. */
async function readPullTicket(rest: string, scope: RequestScope) {
  const [, id, encoded = ''] = rest.match(/^([0-9a-f-]{36})\/([^/]{1,3000})$/) ?? []
  const path = decoded(encoded)
  if (!id || !path || path.length > 1024) return scope.finish(400)
  const { pulls } = scope.chat
  return readOffered(scope, pulls, () => pulls.ticket(id, path))
}

/** `rest`: Session, Art und Kennung, wie `linkedPath` sie schreibt. */
async function readLinked(rest: string, scope: RequestScope) {
  const [, session, kind, id] = rest.match(/^([0-9a-f-]{36})\/([a-z-]{1,20})\/([^/]{1,600})$/) ?? []
  const link = v.safeParse(v.object(linkRef), { kind, id: decoded(id ?? '') })
  if (!session || !link.success) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.abouts.linked(session, link.output))
}

/** `rest`: Projekt und Agent, wie `agentLinksPath` sie schreibt. */
async function readAgentLinks(rest: string, scope: RequestScope) {
  const [, project, encoded = ''] = rest.match(/^([0-9a-f-]{36})\/([^/]{1,768})$/) ?? []
  const address = decoded(encoded)
  if (!project || !address || address.length > 256) return scope.finish(400)
  return readSlowly(scope, () => scope.chat.abouts.ofAgent(project, address))
}
/** Leer, wenn die Adresse falsch geschrieben ist. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return ''
  }
}

/** Ein Bericht; eine eigene Seite nennt die Adresse, unter der ihr Rahmen sie für dieses Gerät lädt. */
async function readPage(id: string, { chat, cards, token }: RequestScope) {
  const read = await chat.pages.read(id)
  if (!read || 'reason' in read || !read.drawn) return read
  const { drawn, ...page } = read
  return { ...page, draft: cards.address(token, id, drawn) }
}

type ItemWay = (id: string, scope: RequestScope, response: ServerResponse) => Promise<void> | void
/** Jede Adresse, hinter der eine Kennung steht. */
const items: readonly (readonly [item: string, way: ItemWay])[] = [
  [remoteItems.events, (topic, scope, response) => changes(response, topic, scope)],
  [remoteItems.chat, readSession],
  [remoteItems.history, readEarlier],
  [remoteItems.aboutAtOnce, (id, scope) => readSlowly(scope, () => scope.chat.abouts.readAtOnce(id))],
  [remoteItems.about, (id, scope) => readSlowly(scope, () => scope.chat.abouts.read(id))],
  [remoteItems.offer, (project, scope) => readStarts(scope, project)],
  [remoteItems.place, (id, scope) => readAhead(scope, () => scope.chat.ideas.place(id))],
  [remoteItems.work, (id, scope) => readAhead(scope, () => scope.chat.works.look(id))],
  [remoteItems.pullSessions, readPullSessions],
  [remoteItems.pullTicket, readPullTicket],
  [
    inboxSearchPath,
    (rest, scope) => {
      const [project, encoded, extra] = rest.split('/')
      const term = decoded(encoded ?? '').trim()
      if (extra !== undefined || !project || !v.is(v.pipe(v.string(), v.uuid()), project) || !term || term.length > 160)
        return scope.finish(400)
      const { inbox } = scope.chat
      return readOffered(scope, inbox, () => inbox.list({ project, term }))
    }
  ],
  [remoteItems.inboxChat, (id, scope) => readOffered(scope, scope.chat.inbox, () => scope.chat.inbox.read(id))],
  [remoteItems.agent, readAgent],
  [remoteItems.checkContent, readCheckContent],
  [remoteItems.checkDocument, readCheckDocument],
  [remoteItems.checksOfPull, readPullChecks],
  [remoteItems.page, (id, scope) => readSlowly(scope, () => readPage(id, scope))],
  [remoteItems.pageTicket, readTicket],
  [remoteItems.linked, readLinked],
  [remoteItems.agentLinks, readAgentLinks],
  [remoteItems.find, readFound],
  [remoteItems.image, readImage],
  [remoteItems.pastPulls, readPast],
  [remoteItems.pullAtOnce, (id, scope) => readOffered(scope, scope.chat.pulls, () => scope.chat.pulls.readAtOnce(id))],
  [remoteItems.pull, (id, scope) => readOffered(scope, scope.chat.pulls, () => scope.chat.pulls.read(id))]
]

async function readItem(url: string, response: ServerResponse, scope: RequestScope) {
  for (const [item, way] of items) {
    const id = idIn(item, url)
    if (id !== undefined) return way(id, scope, response)
  }
  return scope.finish(404)
}

export async function read(url: string, response: ServerResponse, scope: RequestScope) {
  if (url === remotePaths.sessions) return listSessions(scope)
  if (url === remotePaths.groups) return reply(scope, scope.chat.groups.list())
  if (url === remotePaths.projects) return readStarts(scope)
  if (url === remotePaths.switcher) return readProjects(scope)
  if (url === remotePaths.update) return reply(scope, scope.chat.update())
  // Lesen darf das jedes gekoppelte Gerät, wie die Sessions.
  const { pulls, inbox, agents } = scope.chat
  if (url === remotePaths.pulls) return readOffered(scope, pulls, pulls.list)
  if (url === remotePaths.pullFeatures) return readOffered(scope, pulls, pulls.withFeatures)
  if (url === remotePaths.waiting) return readOffered(scope, pulls, pulls.waiting)
  if (url === remotePaths.inbox) return readOffered(scope, inbox, inbox.list)
  if (url === remotePaths.pages) return readSlowly(scope, scope.chat.pages.list)
  if (url === remotePaths.agents) return readOffered(scope, agents, agents.list)
  if (url === remotePaths.grants) return readGrants(scope)
  if (url === remotePaths.checks) return readSlowly(scope, scope.chat.checks.list)
  if (url === remotePaths.access) return readAccess(scope)
  return readItem(url, response, scope)
}
