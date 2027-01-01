import { X509Certificate } from 'node:crypto'
import { processLanguage } from '../../../shared/i18n/current'
import { idIn, remoteItems, remotePaths } from '../../../shared/remote'
import { checkLocal, firewall } from './diagnostics'
import { draftCards, type DraftCards } from './draft-cards'
import { draftHeaders, readDraft } from './drafts'
import { manifest, worker } from './install'
import { post } from './orders'
import { finishResponse } from './finish'
import { outcomes, type Outcomes } from './outcomes'
import type { RemoteLog } from './pairing-log'
import { read } from './reads'
import type { Devices, Finish, RequestScope, Unfetched } from './scope'
import { limitPerSender } from './sender-limit'
import { approvedIdentity } from './approved-identity'
import { addresses, privateAddress } from './identity'
import { pairing } from './pairing'
import { createServer } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { PlatformId } from '../../ports/host-platform'
import type { CertificateTrust, PairedDevices, RemoteChat, RemoteControl } from '../../ports/remote-control'
import { pageFiles, pageVersion, personalized, type PageFiles } from './page-files'

type Icons = (size: number) => Buffer

/** Der Port der Freigabe; Anleitung und Firewall-Hinweis nennen ihn. */
const PORT = 47831

/** So lange darf eine Anfrage brauchen, bis sie ganz da ist: Bilder über ein schwaches WLAN dauern. */
const REQUEST_MS = 45_000

/** Der Ordner der gebauten Handyseite, relativ zum Bündel des Hauptprozesses (out/main), nicht zu dieser Datei. */
const PAGE_ROOT = join(import.meta.dirname, '../phone')

/**
 * Die Handyseite lädt nur eigene Dateien: kein Skript und kein Stil in der Seite, kein eval, nichts aus dem Internet.
 * `data:` zeigt die Bilder, die man gerade anhängt; `style-src` und `font-src` gelten den Stilen und Schriften des Bündels.
 * Ein Rahmen zeigt nur eigene Seiten der Agenten (`./drafts`); die Richtlinie verhindert auch, dass er woandershin führt.
 */
const policyFor = (origin: string) =>
  `default-src 'none'; manifest-src 'self'; worker-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; frame-src ${origin}${remoteItems.draft}`

/**
 * So lange wartet eine Antwort auf Angebot oder Start; danach sagt 202, dass es noch läuft, und das Handy fragt mit
 * derselben Kennung nach. Kürzer als die Leerlaufgrenze der Verbindung (`server.setTimeout`) und das Zeitlimit der Seite.
 */
const PATIENCE_MS = 4000

/**
 * So lange bleibt eine ruhende Verbindung offen: länger als die 15 s, in denen das Handy in Ruhe nachfragt (`use-live.ts`).
 * Mit der Vorgabe von Node (5 s) schloss der Rechner sie gerade dann, wenn ein Auftrag kam (remote-control/380). Nicht viel
 * länger: Was ein schlafendes Handy offen lässt, zählt gegen `CONNECTIONS_PER_SENDER`.
 */
const IDLE_MS = 25_000

/** Die Seite selbst, die der Server ohne Anmeldung und ohne Daten aus Sessions liefert, und wie lange er wartet. */
interface Serving {
  page: PageFiles
  icons?: Icons | undefined
  /** Ohne Angabe `PATIENCE_MS`. */
  patienceMs?: number | undefined
}
/** Dazu, was für die ganze Freigabe gleich bleibt. */
interface Served extends Serving {
  outcomes: Outcomes
  unfetched: Unfetched
  cards: DraftCards
  version: string
}

function assets(url: string, devices: Devices, finish: Finish, { page, icons, version }: Served) {
  switch (url) {
    case '/manifest.webmanifest':
      return finish(200, manifest, 'application/manifest+json')
    case '/worker.js':
      return finish(200, worker, 'text/javascript')
    case '/icon-192.png':
    case '/icon-512.png':
      return icons ? finish(200, icons(url === '/icon-192.png' ? 192 : 512), 'image/png') : finish(404)
  }
  const file = page.get(url)
  if (!file) return false
  finish(200, url === '/' ? personalized(file, processLanguage(), devices.scope, version) : file.data, file.kind)
  return true
}

async function pair({ headers, socket }: IncomingMessage, { chat, devices, token, finish }: RequestScope) {
  const name = headers['user-agent']?.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/i)?.[0] ?? ''
  const credential = await devices.exchange(token, name, socket.remoteAddress)
  if (!credential || !chat.current()) return finish(401)
  // Ohne Antwort: Der Code stimmte, das Handy soll nicht „Zugangscode prüfen“ sagen.
  if (typeof credential !== 'string') return void socket.destroy()
  finish(200, credential)
}

function trusted(request: IncomingMessage, host: string) {
  const address = request.socket.remoteAddress ?? ''
  if (address !== '127.0.0.1' && !privateAddress(address)) return false
  if (request.headers.host !== host) return false
  return request.method !== 'POST' || request.headers.origin === 'https://' + host
}

const tokenOf = ({ authorization }: IncomingMessage['headers']): string =>
  authorization?.match(/^Bearer (\d{6}|[0-9a-f]{64})$/)?.[1] ?? ''

async function respond(
  request: IncomingMessage,
  response: ServerResponse,
  chat: RemoteChat,
  devices: Devices,
  serving: Served
) {
  const { headers, socket, method, url = '' } = request
  const host = socket.localAddress + ':' + socket.localPort
  const origin = 'https://' + host
  const drawn = idIn(remoteItems.draft, url) !== undefined
  const finish = finishResponse(
    request,
    response,
    drawn ? draftHeaders(url, origin) : { 'Content-Security-Policy': policyFor(origin) }
  )
  if (!trusted(request, host) || !chat.current()) return finish(403)
  if (method === 'HEAD' && url === remotePaths.health) return finish(204)
  const { patienceMs = PATIENCE_MS, outcomes: kept, unfetched, cards, version } = serving
  if (method === 'GET' && drawn) return readDraft(url, { cards, chat, devices, finish })
  if (method === 'GET' && assets(url, devices, finish, serving) !== false) return
  const token = tokenOf(headers)
  // Ab hier sieht und ändert die Anfrage nur, was das Tor diesem Token erlaubt.
  const gated = chat.withToken(token)
  const open = () => gated.projects.list().flatMap(({ id, closed }) => (closed ? [] : [id]))
  return answer(request, response, {
    token,
    chat: gated,
    devices,
    finish,
    patienceMs,
    asked: () => [token, devices.starts(token), devices.controls(token), url].join(' '),
    open,
    unfetched,
    outcomes: kept,
    cards,
    version,
    allowed: () => chat.current() && devices.allows(token)
  })
}

/** Beantwortet, was nur mit einem Token geht: das Koppeln und danach jeden Weg der Handyseite. */
async function answer(request: IncomingMessage, response: ServerResponse, scope: RequestScope) {
  const { method, url = '' } = request
  const { finish } = scope
  if (method === 'POST' && url === remotePaths.pair) return pair(request, scope)
  if (!scope.allowed()) return finish(401)
  if (method === 'GET')
    return read(url, response, scope).catch(() => {
      if (response.headersSent) return response.destroy()
      finish(scope.allowed() ? 503 : 401)
    })
  if (method === 'POST') return post(request, scope)
  finish(405)
}
/** Womit der Server arbeitet. Die App nimmt immer die Vorgaben; der E2E-Bau trennt sich damit von ihr. */
export interface RemotePlace {
  /** Der Ordner der gebauten Seite; ohne sie führte der QR-Code ins Leere. */
  pageRoot: string
  /** Zertifikat und Schlüssel. */
  folder: string
  /** Die Adressen zur Wahl, die beste zuerst. */
  addresses: string[]
  port: number
}

/** Was der Kern der Freigabe mitgibt; `log` und `invites` wie bei `RemoteControl`. */
interface RemoteParts {
  chat: RemoteChat
  devices: PairedDevices
  certificate: CertificateTrust
  log?: RemoteLog | undefined
  invites?: boolean | undefined
}

export async function serveRemote(
  { chat, devices: paired, certificate, log, invites }: RemoteParts,
  icons: Icons,
  platform: PlatformId,
  place: Partial<RemotePlace> = {}
): ReturnType<RemoteControl> {
  const { pageRoot = PAGE_ROOT, folder = join(homedir(), '.minimap-remote'), port = PORT } = place
  let devices: Devices | undefined
  try {
    const page = await pageFiles(pageRoot)
    if (!page) return { reason: 'unbuilt' }
    const ips = place.addresses ?? addresses()
    if (!ips.length) return { reason: 'network' }
    const credentials = await approvedIdentity(certificate, folder, ips)
    if ('reason' in credentials) return credentials
    devices = pairing(paired, chat.id, log, invites)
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
  devices: Devices,
  serving: Serving,
  port = PORT,
  platform?: PlatformId
): ReturnType<RemoteControl> {
  const serves = {
    ...serving,
    outcomes: outcomes(),
    unfetched: new Map(),
    cards: draftCards(),
    version: pageVersion(serving.page)
  }
  const server = createServer(
    { key, cert, minVersion: 'TLSv1.2', requestTimeout: REQUEST_MS, headersTimeout: 5000, handshakeTimeout: 5000 },
    (req, res) => {
      void respond(req, res, chat, devices, serves).catch(() => res.destroy())
    }
  )
  server.maxConnections = 64
  limitPerSender(server)
  server.setTimeout(15000)
  server.keepAliveTimeout = IDLE_MS
  function dispose(cause?: 'forgotten') {
    devices.close(cause)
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
            details: () => ({ fingerprint, custom, checked, firewall: rule }),
            invite: devices.invite,
            get code() {
              return devices.invitation()
            },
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
