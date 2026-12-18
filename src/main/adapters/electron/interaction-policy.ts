/**
 * Die Gast-Policy der Interaktionsseiten (Auftrag 03, Q1, Q31, sicherheit.md):
 * ein eigener `BrowserHost` mit dieser Policy statt der Quellpolicy des
 * Studios. Je offener Instanz eine eigene flüchtige Partition aus einem Vorrat
 * (`interaction:p<n>`): Electron gibt eine Session nie frei, darum wird eine
 * Partition wiederverwendet, aber nie von zwei Instanzen zugleich und erst,
 * nachdem der Host sie geleert hat und hier ihr Cache geleert ist. An
 * ihrer Session dieselben Ablehnungen wie im Studio (`denyEverything`), jede
 * Anfrage gegen das eigene Paket geprüft, Dateien des Pakets über das eigene
 * Schema (`minimap-interaction://package/…`) mit der Rahmen-CSP und alles
 * andere über den abweisenden Proxy. Am Gast: keine Pop-ups, WebRTC nur über
 * den Proxy, keine Navigation weg vom Dokument, keine Dialoge und keine
 * Dateiauswahl. Der Rückweg ist die Brücke aus `interaction-bridge.ts`.
 *
 * Geschlossen bei Fehlern: Scheitert ein Schritt oder passt das Nachlesen von
 * Schema, Proxy, Partition und Gast nicht, lädt kein Gast
 * (`capability-unavailable`), und jede Anfrage eines Gastes ohne alle Haken
 * bleibt abgewiesen. Befehle an die Seite über CDP kommen erst an, wenn ihr
 * Renderer steht, also mit dem ersten Laden: Dateiauswahl und Brücke sind
 * darum keine Bedingung vor dem Laden. Scheitern sie, endet der Gast.
 * Die Adresse ist eine Quelle `file` mit der Paketwurzel als `root`, der
 * HTML-Datei als `entry` und der Instanz als `isolation`.
 */
import type { Session, WebContents } from 'electron'
import type { Refused } from '../../../shared/file-problem'
import { withGuestSdk, type GuestProposal } from '../../../shared/interactions/guest-bridge'
import {
  INTERACTION_SCHEME,
  PACKAGE_CSP,
  PACKAGE_FILE_BYTES,
  allowsPackageRequest,
  interactionInstanceOf,
  interactionPartitionOf,
  isPackageDocument,
  packageFileOf,
  packageUrlOf
} from '../../../shared/interactions/guest-package'
import type { InteractionPackages } from '../../ports/interaction-packages'
import { denyEverything, refuseDialogs, type GuestPolicy } from './guest-policy'
import type { DenyProxy } from './guest-proxy'
import { installBridge } from './interaction-bridge'

const unavailable: Refused<'capability-unavailable'> = { reason: 'capability-unavailable' }
const WEBRTC_POLICY = 'disable_non_proxied_udp'

const PACKAGE_HEADERS = {
  'Content-Security-Policy': PACKAGE_CSP,
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'X-DNS-Prefetch-Control': 'off'
}

type PackageFiles = Pick<InteractionPackages, 'read'>

/**
 * Die Antwort des Schemas: eine Datei des Pakets unter `root` (dem Stand des
 * Pakets, `InteractionPackages.snapshot`), genau die geprüfte Datei ohne
 * Verweis und harten Link (`read`), höchstens `PACKAGE_FILE_BYTES`; alles
 * andere 404. Eine HTML-Datei bekommt das SDK als erstes Skript.
 */
export async function packageResponse(files: PackageFiles, root: string, url: string): Promise<Response> {
  const file = packageFileOf(url)
  if (!file) return new Response(null, { status: 404 })
  const read = await files.read(root, file.entry, PACKAGE_FILE_BYTES)
  if ('reason' in read) return new Response(null, { status: 404 })
  const html = file.type.startsWith('text/html')
  const body = html ? new TextEncoder().encode(withGuestSdk(new TextDecoder().decode(read))) : read
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { ...PACKAGE_HEADERS, 'Content-Type': file.type }
  })
}

/** Nachlesen an der Session: Schema da, flüchtig, ohne Preload, jede Adresse über den Proxy. */
async function isolated(session: Session, port: number): Promise<boolean> {
  if (!session.protocol.isProtocolHandled(INTERACTION_SCHEME)) return false
  if (session.isPersistent() || session.getPreloadScripts().length > 0) return false
  const expected = `PROXY 127.0.0.1:${port}`
  const routes = await Promise.all(
    ['http://127.0.0.1/', 'http://localhost:5173/', 'https://example.com/'].map((url) => session.resolveProxy(url))
  )
  return routes.every((route) => route === expected)
}

interface InteractionPolicyParts {
  files: PackageFiles
  proxy: DenyProxy
  /** Was ein Gast meldet, mit seiner Instanz: ein Vorschlag, nie eine Antwort. */
  proposals(instance: string, proposal: GuestProposal): void
}

export function createInteractionPolicy({ files, proxy, proposals }: InteractionPolicyParts): GuestPolicy {
  /** Gäste, deren Haken aus `prepareGuest` alle stehen. Nur ihre Anfragen gehen durch. */
  const guarded = new Set<number>()
  /** Instanz und Paketwurzel je Gast, gesetzt in `prepareGuest`. */
  const instances = new WeakMap<WebContents, { instance: string; root: string }>()
  /** Der Vorrat: alle je angelegten Partitionen, die belegten mit ihrer Instanz und deren Paketwurzel. */
  const pool: string[] = []
  const taken = new Map<string, { instance: string; root: string }>()
  const assigned = new Map<string, string>()
  /** Die nachgelesene Session je Partition; der Host bereitet jede nur einmal vor. */
  const sessions = new Map<string, Session>()

  /** Die Partition der Instanz: die schon belegte oder eine freie aus dem Vorrat. */
  function partitionFor(instance: string, root: string): string {
    const known = assigned.get(instance)
    if (known) return known
    const free = pool.find((partition) => !taken.has(partition)) ?? interactionPartitionOf(`p${pool.length + 1}`)
    if (!pool.includes(free)) pool.push(free)
    taken.set(free, { instance, root })
    assigned.set(instance, free)
    return free
  }

  /** Die Paketwurzel, die das Schema dieser Partition gerade liefert; frei: keine. */
  const rootOf = (partition: string): string | undefined => taken.get(partition)?.root

  async function prepare(session: Session, partition: string): Promise<boolean> {
    denyEverything(session)
    // Ohne Filter: alle Schemata, auch ohne `webContentsId` (Service Worker), die abgewiesen bleiben.
    session.webRequest.onBeforeRequest(({ url, webContentsId }, decide) => {
      const allowed = webContentsId !== undefined && guarded.has(webContentsId) && allowsPackageRequest(url)
      decide({ cancel: !allowed })
    })
    // Ein neuer Versuch nach einem Fehlschlag: Das Schema steht womöglich schon, ein zweites `handle` würfe.
    if (session.protocol.isProtocolHandled(INTERACTION_SCHEME)) session.protocol.unhandle(INTERACTION_SCHEME)
    session.protocol.handle(INTERACTION_SCHEME, (request) => {
      const root = rootOf(partition)
      return root === undefined ? new Response(null, { status: 404 }) : packageResponse(files, root, request.url)
    })
    const port = await proxy.port()
    if (port === undefined) return false
    await session.setProxy({
      mode: 'fixed_servers',
      proxyRules: `http://127.0.0.1:${port}`,
      proxyBypassRules: '<-loopback>'
    })
    return isolated(session, port)
  }

  function guard(contents: WebContents, document: string, blocked: () => void): void {
    contents.setWebRTCIPHandlingPolicy(WEBRTC_POLICY)
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    const stay = (event: { url: string; isMainFrame: boolean; preventDefault(): void }) => {
      if (event.isMainFrame && isPackageDocument(document, event.url)) return
      event.preventDefault()
      if (event.isMainFrame) blocked()
    }
    contents.on('will-navigate', stay)
    contents.on('will-frame-navigate', stay)
    contents.on('will-redirect', stay)
    contents.on('will-attach-webview', (event) => event.preventDefault())
    contents.once('destroyed', () => void guarded.delete(contents.id))
    guarded.add(contents.id)
  }

  return {
    partitionOf(_owner, address) {
      const instance = interactionInstanceOf(address)
      return instance && address.kind === 'file' ? partitionFor(instance, address.root) : interactionPartitionOf('')
    },
    urlOf(_owner, address) {
      if (!interactionInstanceOf(address) || address.kind !== 'file') return { reason: 'invalid-address' }
      return packageUrlOf(address.entry)
    },
    async prepareSession(session, address) {
      const instance = interactionInstanceOf(address)
      if (!instance || address.kind !== 'file') return { reason: 'invalid-address' }
      const partition = partitionFor(instance, address.root)
      try {
        if (!(await prepare(session, partition))) return unavailable
      } catch {
        return unavailable
      }
      sessions.set(partition, session)
      return undefined
    },
    async released(partition) {
      const owner = taken.get(partition)
      if (!owner) return
      const cleared = await (sessions.get(partition)?.clearCache() ?? Promise.resolve()).then(
        () => true,
        () => false
      )
      assigned.delete(owner.instance)
      // Ein Cache, der nicht leer wurde, bleibt belegt: Diese Partition vergibt der Vorrat nicht mehr.
      if (cleared) taken.delete(partition)
    },
    prepareGuest(contents, address, blocked) {
      const instance = interactionInstanceOf(address)
      if (!instance || address.kind !== 'file') return
      instances.set(contents, { instance, root: address.root })
      try {
        guard(contents, packageUrlOf(address.entry), blocked)
      } catch {
        guarded.delete(contents.id)
      }
    },
    async checkGuest(contents) {
      const guest = instances.get(contents)
      const partition = guest && assigned.get(guest.instance)
      const prepared = partition && sessions.get(partition)
      if (!guest || !partition || !prepared || !guarded.has(contents.id)) return unavailable
      // Eine andere Wurzel unter derselben Instanz bekäme die Dateien der ersten: nicht laden.
      if (contents.session !== prepared || guest.root !== rootOf(partition)) return unavailable
      return contents.getWebRTCIPHandlingPolicy() === WEBRTC_POLICY ? undefined : unavailable
    },
    async debuggerAttached(contents) {
      refuseDialogs(contents)
      // Der Gast hängt den Debugger schon beim Anlegen an, vor `prepareGuest`: Die Instanz kommt später.
      const deliver = (proposal: GuestProposal) => {
        const guest = instances.get(contents)
        if (guest && guarded.has(contents.id)) proposals(guest.instance, proposal)
      }
      if (!(await installBridge(contents, deliver)) && !contents.isDestroyed()) contents.close()
    }
  }
}
