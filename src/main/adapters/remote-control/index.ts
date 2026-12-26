import { X509Certificate } from 'node:crypto'
import { processLanguage } from '../../../shared/i18n/current'
import { remotePaths } from '../../../shared/remote'
import { checkLocal, firewall } from './diagnostics'
import { manifest, worker } from './install'
import { post } from './orders'
import { outcomes, type Outcomes } from './outcomes'
import type { RemoteLog } from './pairing-log'
import { read } from './reads'
import type { Devices, Finish, RequestScope } from './scope'
import { limitPerSender } from './sender-limit'
import { addresses, identity, pairing, privateAddress } from './identity'
import { createServer } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { PlatformId } from '../../ports/host-platform'
import type { RemoteChat, RemoteControl } from '../../ports/remote-control'
import { pageFiles, personalized, type PageFiles } from './page-files'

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
 */
const CONTENT_SECURITY_POLICY =
  "default-src 'none'; manifest-src 'self'; worker-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

/**
 * So lange wartet eine Antwort auf Angebot oder Start; danach sagt 202, dass es noch läuft, und das Handy fragt mit
 * derselben Kennung nach. Kürzer als die Leerlaufgrenze der Verbindung (`server.setTimeout`) und das Zeitlimit der Seite.
 */
const PATIENCE_MS = 6000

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
      return finish(200, worker, 'text/javascript')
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
  serving: Serving & { outcomes: Outcomes }
) {
  const finish = finishResponse(response)
  const { headers, socket, method, url = '' } = request
  const host = socket.localAddress + ':' + socket.localPort
  if (!trusted(request, host) || !chat.current()) return finish(403)
  if (method === 'HEAD' && url === remotePaths.health) return finish(204)
  if (method === 'GET' && assets(url, devices, finish, serving) !== false) return
  const token = headers.authorization?.match(/^Bearer (\d{6}|[0-9a-f]{64})$/)?.[1] ?? ''
  const { patienceMs = PATIENCE_MS, outcomes: kept } = serving
  const scope = {
    token,
    chat,
    devices,
    finish,
    patienceMs,
    outcomes: kept,
    allowed: () => chat.current() && devices.allows(token)
  }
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
  log?: RemoteLog,
  invites = true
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
    devices = await pairing(folder, chat.id, log, invites)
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
  const serves = { ...serving, outcomes: outcomes() }
  const server = createServer(
    { key, cert, minVersion: 'TLSv1.2', requestTimeout: REQUEST_MS, headersTimeout: 5000, handshakeTimeout: 5000 },
    (req, res) => {
      void respond(req, res, chat, devices, serves).catch(() => res.destroy())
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
