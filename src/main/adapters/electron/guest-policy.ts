/**
 * Die Quellpolicy der Gäste im Adapter (S9, design-studio/11, Spike 04
 * „Empfohlene Quellpolicy“): je registrierter Quelle eine flüchtige Partition,
 * an ihrer Session alle Rechte, Geräte, Bildschirmaufnahmen und Downloads
 * abgelehnt, jede Anfrage gegen die Policy geprüft (alle Schemata, auch Service
 * Worker ohne `webContentsId`), Projekt-HTML über das eigene Schema mit genau
 * einer Datei und alles über den abweisenden Proxy. Am Gast: keine Pop-ups,
 * WebRTC nur über den Proxy, Navigationen und Redirects nach der Policy, über
 * CDP vom ersten Laden an keine Dateiauswahl und keine JS-Dialoge (S16).
 * Die Entscheidungen selbst stehen in `src/shared/browser-policy.ts`.
 * Bewusst nicht: `setCertificateVerifyProc` (S1); die Lücke
 * `document.execCommand('copy')` bleibt (S15).
 */
import type { Session, WebContents } from 'electron'
import { absolutePath } from '../../../shared/brands'
import type { BrowserReason } from '../../../shared/browser'
import {
  GUEST_SCHEME,
  allowsGuestRequest,
  guestFileUrl,
  guestUrlOf,
  proxyBypassOf,
  sourceKeyOf
} from '../../../shared/browser-policy'
import { PREVIEW_HTML_BYTES } from '../../../shared/explorer'
import type { Refused } from '../../../shared/file-problem'
import { FRAME_CSP } from '../../../shared/preview-frame'
import type { BrowserOwner, GuestAddress } from '../../ports/browser-host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { DenyProxy } from './guest-proxy'
import { guestNetwork } from './guest-network'

export interface GuestPolicy {
  network?: ReturnType<typeof guestNetwork>['watch']
  /** Die flüchtige Partition der registrierten Quelle, nie mit `persist:`. */
  partitionOf(owner: BrowserOwner, address: GuestAddress): string
  /** Die Adresse, die der Gast lädt, oder warum nicht. */
  urlOf(owner: BrowserOwner, address: GuestAddress): string | Refused<BrowserReason>
  /**
   * Einmal je Partition, vor ihrem ersten Gast: Rechte, Downloads, Netz, Schema,
   * Proxy. Scheitert der Proxy, lädt in dieser Partition kein Gast.
   */
  prepareSession(session: Session, address: GuestAddress): Promise<Refused<BrowserReason> | undefined>
  /** Je Gast vor dem ersten Laden, der Debugger hängt schon (S16). */
  /** `blocked`: Eine Hauptrahmen-Navigation wurde angehalten (die laufende endet als `blocked-origin`). */
  prepareGuest(contents: WebContents, address: GuestAddress, blocked: () => void): void
  /** Nach jedem Anhängen des Debuggers, auch nach dem Lösen und Neuladen: CDP-Abfangregeln; das Laden wartet darauf. */
  debuggerAttached(contents: WebContents): Promise<void>
  /**
   * Vor dem ersten Laden eines Gastes, nach `prepareGuest`: ob seine Abschottung
   * steht. Ein Grund heißt: Der Gast lädt nicht (Interaktionsgast, Auftrag 03).
   */
  checkGuest?(contents: WebContents): Promise<Refused<BrowserReason> | undefined>
  /** Der letzte Tab der Partition ist zu und sie ist geleert: Die Policy darf sie wieder vergeben. */
  released?(partition: string): Promise<void>
}

/** Die Partition je Fenster und Quelle, flüchtig. */
export function partitionOf(owner: BrowserOwner, address: GuestAddress): string {
  return `studio:${owner.pageId}:${sourceKeyOf(address)}`
}

const FILE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': FRAME_CSP,
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'X-DNS-Prefetch-Control': 'off'
}

/** Die Antwort des Schemas: genau die eine Datei, frisch von der Platte; alles andere 404. */
export async function fileResponse(
  files: Pick<EnvironmentFiles, 'readBytes'>,
  address: Extract<GuestAddress, { kind: 'file' }>,
  url: string
): Promise<Response> {
  if (url.split('#', 1)[0] !== guestFileUrl(address.entry)) return new Response(null, { status: 404 })
  const read = await files.readBytes(absolutePath(address.root), address.entry, PREVIEW_HTML_BYTES)
  if ('reason' in read) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(read.data), { status: 200, headers: FILE_HEADERS })
}

/** Rechte, Geräte, Bildschirm, Auswahl von HID/USB/seriell und Downloads: alles abgelehnt. Auch für Interaktionsgäste. */
export function denyEverything(session: Session): void {
  // Ohne Handler gewährt Electron jedes Recht (Spike 04); die der App gelten nur für `defaultSession`.
  session.setPermissionRequestHandler((_contents, _permission, grant) => grant(false))
  session.setPermissionCheckHandler(() => false)
  session.setDevicePermissionHandler(() => false)
  session.setDisplayMediaRequestHandler((_request, grant) => grant(null))
  session.on('select-hid-device', (event, _details, choose) => {
    event.preventDefault()
    choose()
  })
  session.on('select-serial-port', (event, _ports, _contents, choose) => {
    event.preventDefault()
    choose('')
  })
  session.on('select-usb-device', (event, _details, choose) => {
    event.preventDefault()
    choose()
  })
  session.on('will-download', (event) => event.preventDefault())
}

/** Gäste, an deren Debugger die Abfangregeln für Dialoge schon hören (das Hören bleibt über ein neues Anhängen). */
const listening = new WeakSet<WebContents>()

/** `alert`, `confirm`, `prompt` abgelehnt; `beforeunload` lässt gehen, sonst hielte die Seite das Neuladen auf. Einmal je Gast. */
export function refuseDialogs(contents: WebContents): void {
  if (listening.has(contents)) return
  listening.add(contents)
  const cdp = contents.debugger
  cdp.on('message', (_event, method, params: { type?: string }) => {
    if (method === 'Page.javascriptDialogOpening')
      cdp.sendCommand('Page.handleJavaScriptDialog', { accept: params.type === 'beforeunload' }).catch(() => undefined)
  })
}

interface PolicyParts {
  files: Pick<EnvironmentFiles, 'readBytes'>
  proxy: DenyProxy
}

export function createSourcePolicy({ files, proxy }: PolicyParts): GuestPolicy {
  const network = guestNetwork()

  return {
    partitionOf,
    network: network.watch,
    urlOf: (_owner, address) => guestUrlOf(address),
    async prepareSession(session, address) {
      denyEverything(session)
      // Ohne Filter: alle Schemata, auch Anfragen von Service Workern.
      session.webRequest.onBeforeRequest((details, decide) => {
        const cancel = !allowsGuestRequest(address, details.url)
        if (!cancel) network.started(session, details.id, details.webContentsId)
        decide({ cancel })
      })
      if (address.kind === 'file') {
        // Ein neuer Versuch nach einem Fehlschlag (der Host merkt sich nur Gelungenes): ein zweites `handle` würfe.
        if (session.protocol.isProtocolHandled(GUEST_SCHEME)) session.protocol.unhandle(GUEST_SCHEME)
        session.protocol.handle(GUEST_SCHEME, (request) => fileResponse(files, address, request.url))
      }
      const port = await proxy.port()
      if (port === undefined) return { reason: 'capability-unavailable' }
      try {
        await session.setProxy({
          mode: 'fixed_servers',
          proxyRules: `http://127.0.0.1:${port}`,
          proxyBypassRules: proxyBypassOf(address)
        })
      } catch {
        return { reason: 'capability-unavailable' }
      }
      return undefined
    },
    prepareGuest(contents, address, blocked) {
      contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
      contents.setWindowOpenHandler(() => ({ action: 'deny' }))
      const guard = (event: { url: string; isMainFrame: boolean; preventDefault(): void }) => {
        if (allowsGuestRequest(address, event.url)) return
        event.preventDefault()
        if (event.isMainFrame) blocked()
      }
      contents.on('will-navigate', guard)
      contents.on('will-frame-navigate', guard)
      contents.on('will-redirect', guard)
    },
    async debuggerAttached(contents) {
      const cdp = contents.debugger
      refuseDialogs(contents)
      try {
        await cdp.sendCommand('Page.enable')
        await cdp.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true })
      } catch {
        // Gelöst oder abgestürzt: Das nächste Anhängen setzt die Regeln neu.
      }
    }
  }
}
