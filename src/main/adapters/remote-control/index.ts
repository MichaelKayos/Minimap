import { remoteText } from '../../../shared/i18n/remote'
import { X509Certificate } from 'node:crypto'
import { processLanguage } from '../../../shared/i18n/current'
import {
  idIn,
  remoteAction,
  remoteCommand,
  remoteHeaders,
  remoteItems,
  remotePaths,
  remoteStart,
  type RemoteReceipt,
  type RemoteView
} from '../../../shared/remote'
import { checkLocal, firewall } from './diagnostics'
import { manifest, worker } from './install'
import type { RemoteLog } from './pairing-log'
import { limitPerSender } from './sender-limit'
import { stream } from './stream'
import { addresses, identity, pairing, privateAddress } from './identity'
import { createServer } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import type { PlatformId } from '../../ports/host-platform'
import type { RemoteChat, RemoteControl } from '../../ports/remote-control'
import { pageFiles, personalized, type PageFiles } from './page-files'

type Icons = (size: number) => Buffer

/** Der Port der Freigabe; Anleitung und Firewall-Hinweis nennen ihn. */
const PORT = 47831

/** Der Ordner der gebauten Handyseite, relativ zum Bündel des Hauptprozesses (out/main), nicht zu dieser Datei. */
const PAGE_ROOT = join(import.meta.dirname, '../phone')

/**
 * Die Handyseite lädt nur eigene Dateien: kein Skript und kein Stil in der Seite, kein eval, nichts aus dem Internet.
 * `style-src` und `font-src` gelten den Stilen und Schriften des Bündels.
 */
const CONTENT_SECURITY_POLICY =
  "default-src 'none'; manifest-src 'self'; worker-src 'self'; img-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

/**
 * So lange wartet eine Antwort auf Angebot oder Start; danach sagt 202, dass es noch läuft, und das Handy fragt mit
 * derselben Kennung nach. Kürzer als die Leerlaufgrenze der Verbindung (`server.setTimeout`) und das Zeitlimit der Seite.
 */
const PATIENCE_MS = 6000

/** Der Wert, oder nichts, wenn er nach `patienceMs` nicht da ist; die Arbeit läuft weiter. */
async function soon<T>({ patienceMs }: RequestScope, work: Promise<T>): Promise<{ value: T } | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), patienceMs)
  })
  try {
    return await Promise.race([work.then((value) => ({ value })), late])
  } finally {
    clearTimeout(timer)
  }
}

async function body(request: IncomingMessage) {
  const size = Number(request.headers['content-length'])
  if (!Number.isInteger(size) || size <= 0 || size > 32768) return
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk)
  const parsed = v.safeParse(v.pipe(v.string(), v.parseJson()), Buffer.concat(chunks).toString())
  return parsed.success ? parsed.output : undefined
}

function finishResponse(response: ServerResponse) {
  return (status: number, data: string | Buffer = '', kind = 'text/plain') => {
    response.writeHead(status, {
      'Content-Type': /^(image|font)\//.test(kind) ? kind : kind + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': CONTENT_SECURITY_POLICY
    })
    response.end(data)
  }
}
type Devices = Awaited<ReturnType<typeof pairing>>
type Finish = (status: number, data?: string | Buffer, kind?: string) => void
interface RequestScope {
  token: string
  chat: RemoteChat
  devices: Devices
  finish: Finish
  patienceMs: number
  allowed(): boolean
}

/** Die Seite selbst, die der Server ohne Anmeldung und ohne Daten aus Sessions liefert, und wie lange er wartet. */
interface Serving {
  page: PageFiles
  icons?: Icons | undefined
  /** Ohne Angabe `PATIENCE_MS`. */
  patienceMs?: number | undefined
}

function assets(url: string, devices: Devices, finish: Finish, { page, icons }: Serving) {
  switch (url) {
    case '/manifest.webmanifest':
      return finish(200, manifest, 'application/manifest+json')
    case '/worker.js':
      return finish(200, worker(remoteText(processLanguage()).offline), 'text/javascript')
    case '/icon-192.png':
    case '/icon-512.png':
      return icons ? finish(200, icons(url === '/icon-192.png' ? 192 : 512), 'image/png') : finish(404)
  }
  const file = page.get(url)
  if (!file) return false
  finish(200, url === '/' ? personalized(file, processLanguage(), devices.scope) : file.data, file.kind)
  return true
}

async function pair({ headers, socket }: IncomingMessage, { chat, devices, token, finish }: RequestScope) {
  const name = headers['user-agent']?.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/i)?.[0] ?? ''
  const credential = await devices.exchange(token, name, socket.remoteAddress)
  if (!credential || !chat.current()) return finish(401)
  finish(200, credential)
}

/** Ob es den Bereich Pull Requests gibt: nur, solange eine Erweiterung sie anbietet. */
const hasPulls = ({ pulls }: RemoteChat) => pulls.available()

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
  const unchanged = () =>
    devices.controls(token) === control && devices.starts(token) === start && hasPulls(chat) === pulls
  return stream(response, chat, id, { allowed: () => allowed() && unchanged(), onChange: devices.onChange })
}

/** Unterbrechen darf, wer Sessions starten oder laufende bedienen darf. */
const mayInterrupt = ({ devices, token }: RequestScope) => devices.controls(token) || devices.starts(token)

/** Antwortet mit dem Gelesenen. Der Zugang kann während des Lesens enden: Dann geht nichts davon hinaus. */
function reply({ allowed, finish }: RequestScope, value: unknown) {
  if (!allowed()) return finish(401)
  if (value === undefined) return finish(404)
  finish(200, JSON.stringify(value), 'application/json')
}

/** Die Session, wie dieses Gerät sie sehen darf. */
function shownTo(scope: RequestScope, view: RemoteView): RemoteView {
  const { devices, token } = scope
  const control = devices.controls(token)
  const shown: RemoteView = { ...view, control }
  if (!control) delete shown.requests
  if (!mayInterrupt(scope)) delete shown.runId
  if (!devices.starts(token)) delete shown.continueIn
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
  reply(scope, offer.value)
}

/** Die Pull Requests der offenen Projekte oder einer davon. Lesen darf sie jedes gekoppelte Gerät, wie die Sessions. */
async function readPulls(scope: RequestScope, id?: string) {
  const { pulls } = scope.chat
  if (!pulls.available()) return scope.finish(404)
  const work: Promise<object | undefined> = id === undefined ? pulls.list() : pulls.read(id)
  const answer = await soon(scope, work)
  if (!answer && scope.allowed()) return scope.finish(202)
  // Die Erweiterung kann während des Lesens ausgehen.
  reply(scope, pulls.available() ? answer?.value : undefined)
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

async function start(input: unknown, scope: RequestScope) {
  const { chat, allowed, devices, token, finish } = scope
  const order = v.safeParse(remoteStart, input)
  if (!order.success) return finish(400)
  const authorized = () => allowed() && devices.starts(token)
  if (!authorized()) return finish(403)
  const started = await soon(scope, chat.starts.start(order.output, authorized))
  if (!allowed()) return finish(401)
  if (!started) return finish(202)
  finish(200, JSON.stringify(started.value), 'application/json')
}

/** `rest`: Session und Eintrag, wie `historyPath` sie schreibt; gelesen wird, was davor steht. */
async function readEarlier(rest: string, scope: RequestScope) {
  const [, id, before] = rest.match(/^([0-9a-f-]{36})\/(\d{1,9})$/) ?? []
  if (!id || !before) return scope.finish(400)
  reply(scope, await scope.chat.earlier(id, Number(before)))
}

async function readItem(url: string, response: ServerResponse, scope: RequestScope) {
  const { events, chat, history, offer, pull, pullSessions } = remoteItems
  const topic = idIn(events, url)
  if (topic !== undefined) return changes(response, topic, scope)
  const session = idIn(chat, url)
  if (session !== undefined) return readSession(session, scope)
  const place = idIn(history, url)
  if (place !== undefined) return readEarlier(place, scope)
  const project = idIn(offer, url)
  if (project !== undefined) return readStarts(scope, project)
  const ofPull = idIn(pullSessions, url)
  if (ofPull !== undefined) return readPullSessions(ofPull, scope)
  const id = idIn(pull, url)
  return id === undefined ? scope.finish(404) : readPulls(scope, id)
}

async function read(url: string, response: ServerResponse, scope: RequestScope) {
  if (url === remotePaths.sessions) return reply(scope, await scope.chat.list())
  if (url === remotePaths.projects) return readStarts(scope)
  if (url === remotePaths.pulls) return readPulls(scope)
  return readItem(url, response, scope)
}

/** Angenommen, oder der Grund, warum nicht. */
function received({ finish }: RequestScope, receipt: RemoteReceipt) {
  if ('value' in receipt) return finish(204)
  finish(409, JSON.stringify(receipt), 'application/json')
}

async function act(input: unknown, scope: RequestScope) {
  const { allowed, devices, token, chat, finish } = scope
  const action = v.safeParse(remoteAction, input)
  if (!action.success) return finish(400)
  const { decision } = action.output
  const authorized = () => allowed() && (decision === 'interrupt' ? mayInterrupt(scope) : devices.controls(token))
  if (!authorized()) return finish(403)
  received(scope, await chat.act(action.output, authorized))
}

async function post(request: IncomingMessage, scope: RequestScope) {
  const { chat, allowed, finish } = scope
  if (request.headers['content-type'] !== 'application/json') return finish(403)
  const input = await body(request)
  if (!allowed()) return finish(401)
  if (request.url === remotePaths.action) return act(input, scope)
  if (request.url === remotePaths.start) return start(input, scope)
  if (request.url !== remotePaths.prompt) return finish(404)
  const parsed = v.safeParse(remoteCommand, input)
  if (!parsed.success) return finish(400)
  const { id, prompt, sequence } = parsed.output
  received(scope, await chat.send(id, prompt, sequence, allowed))
}

function trusted(request: IncomingMessage, host: string) {
  const address = request.socket.remoteAddress ?? ''
  if (address !== '127.0.0.1' && !privateAddress(address)) return false
  if (request.headers.host !== host) return false
  return request.method !== 'POST' || request.headers.origin === 'https://' + host
}

async function respond(
  request: IncomingMessage,
  response: ServerResponse,
  chat: RemoteChat,
  devices: Devices,
  serving: Serving
) {
  const finish = finishResponse(response)
  const { headers, socket, method, url = '' } = request
  const host = socket.localAddress + ':' + socket.localPort
  if (!trusted(request, host) || !chat.current()) return finish(403)
  if (method === 'HEAD' && url === remotePaths.health) return finish(204)
  if (method === 'GET' && assets(url, devices, finish, serving) !== false) return
  const token = headers.authorization?.match(/^Bearer (\d{6}|[0-9a-f]{64})$/)?.[1] ?? ''
  const { patienceMs = PATIENCE_MS } = serving
  const scope = { token, chat, devices, finish, patienceMs, allowed: () => chat.current() && devices.allows(token) }
  if (method === 'POST' && url === remotePaths.pair) return pair(request, scope)
  if (!scope.allowed()) return finish(401)
  if (method === 'GET') return read(url, response, scope)
  if (method === 'POST') return post(request, scope)
  finish(405)
}
/** Womit der Server arbeitet. Die App nimmt immer die Vorgaben; der E2E-Bau trennt sich damit von ihr. */
export interface RemotePlace {
  /** Der Ordner der gebauten Seite; ohne sie führte der QR-Code ins Leere. */
  pageRoot: string
  /** Zertifikat und Kopplungen. */
  folder: string
  /** Die Adressen zur Wahl, die beste zuerst. */
  addresses: string[]
  port: number
}

export async function serveRemote(
  chat: RemoteChat,
  icons: Icons,
  platform: PlatformId,
  place: Partial<RemotePlace> = {},
  log?: RemoteLog
): ReturnType<RemoteControl> {
  const { pageRoot = PAGE_ROOT, folder = join(homedir(), '.minimap-remote'), port = PORT } = place
  let devices: Devices | undefined
  try {
    const page = await pageFiles(pageRoot)
    if (!page) return { reason: 'unbuilt' }
    const ips = place.addresses ?? addresses()
    if (!ips.length) return { reason: 'network' }
    const credentials = await identity(folder, ips)
    if (!credentials) return { reason: 'certificate' }
    devices = await pairing(folder, chat.id, log)
    return await listen(chat, credentials, devices, { icons, page }, port, platform)
  } catch {
    // Wirft schon das Anlegen des Servers, gab es kein `dispose`; die Einladung liefe ohne Freigabe weiter.
    devices?.close()
    return { reason: 'certificate' }
  }
}

export function listen(
  chat: RemoteChat,
  { key, cert, address, custom = false }: { key: string; cert: string; address: string; custom?: boolean },
  devices: Awaited<ReturnType<typeof pairing>>,
  serving: Serving,
  port = PORT,
  platform?: PlatformId
): ReturnType<RemoteControl> {
  const server = createServer(
    { key, cert, minVersion: 'TLSv1.2', requestTimeout: 10000, headersTimeout: 5000, handshakeTimeout: 5000 },
    (req, res) => {
      void respond(req, res, chat, devices, serving).catch(() => res.destroy())
    }
  )
  server.maxConnections = 64
  limitPerSender(server)
  server.setTimeout(15000)
  function dispose() {
    devices.close()
    server.close()
    server.closeAllConnections()
  }
  return new Promise((resolve) => {
    server.on('error', () => {
      dispose()
      resolve({ reason: 'network' })
    })
    server.listen(port, address, () => {
      const bound = server.address()
      if (!bound || typeof bound === 'string' || !chat.current()) {
        dispose()
        resolve({ reason: 'network' })
        return
      }
      const url = 'https://' + address + ':' + bound.port
      const fingerprint = new X509Certificate(cert).fingerprint256
      void Promise.all([
        checkLocal(url, cert),
        platform === 'win32' ? firewall(address, bound.port) : ('unknown' as const)
      ]).then(
        ([checked, rule]) => {
          if (!chat.current() || !checked) {
            dispose()
            resolve({ reason: 'network' })
            return
          }
          resolve({
            url,
            details: () => ({ fingerprint, custom, checked, firewall: rule, devices: devices.devices() }),
            manage: devices.manage,
            invite: devices.invite,
            get code() {
              return devices.invitation()
            },
            remembered: devices.remembered,
            forget: devices.forget,
            unsaved: devices.unsaved,
            save: devices.save,
            dispose
          })
        },
        () => {
          dispose()
          resolve({ reason: 'network' })
        }
      )
    })
  })
}
