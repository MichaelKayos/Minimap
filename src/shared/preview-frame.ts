/**
 * Die gerenderte HTML-Vorschau ohne Electron (`html-vorschau`, Spec 4.1 und
 * 4.3): ihre Adresse, die Regel für die Navigation ihrer Rahmen und was die
 * Oberfläche von ihr erfährt. Die Adresse nennt keinen Pfad, nur ein Ticket des
 * Hauptprozesses und eine Version, die mit jeder Änderung der Datei steigt,
 * damit der Rahmen neu lädt.
 */
import { externalUrl } from './external-url'
import type { FilePreview, PreviewLinkRequest } from './explorer'
import type { PaneId } from './pane'

/** Das eigene Schema der Vorschau. */
export const PREVIEW_SCHEME = 'minimap-preview'

/**
 * Die CSP der Antwort, wie im Plan: Skripte ja, Netz, Rahmen und Formulare
 * nein. Gilt auch für Projekt-HTML im Studio (design-studio/11). Ohne
 * `webrtc 'block'` aus dem Plan: Electron 45 kennt die Direktive nicht, übergeht
 * sie und meldet das in jedem Rahmen (infrastructure/27). WebRTC bleibt eine bekannte
 * Grenze (ADR 0018, dateien/33).
 */
export const FRAME_CSP =
  "sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'"

/** Ein Ticket der Vorschau: 64 Hex-Zeichen, klein. Wer es hat, hat es geprüft oder ausgestellt. */
export type PreviewTicket = string & { readonly __brand: 'PreviewTicket' }

/** Was eine Adresse der Vorschau trägt. */
interface FrameAddress {
  ticket: PreviewTicket
  version: number
}

/** Genau diese Form: Ticket als Host, Pfad `/`, `?v=<Zahl>`. */
const FRAME_URL = new RegExp(`^${PREVIEW_SCHEME}://([0-9a-f]{64})/\\?v=(\\d+)$`)

/** Die Adresse für ein Ticket in dieser Version. */
export function frameUrl(ticket: PreviewTicket, version: number): string {
  return `${PREVIEW_SCHEME}://${ticket}/?v=${version}`
}

/**
 * Ticket und Version einer Adresse der Vorschau, sonst `undefined`. Ein
 * Fragment (`#abschnitt`, nach einem Sprung in der Seite) zählt nicht mit; für
 * jede Stelle, die eine Adresse prüft, gleich.
 */
export function frameAddressOf(url: string): FrameAddress | undefined {
  const match = FRAME_URL.exec(url.split('#', 1)[0] ?? '')
  return match ? { ticket: match[1] as PreviewTicket, version: Number(match[2]) } : undefined
}

/** Was ein Unterrahmen bei einer Navigation darf (Spec 4.3). */
type FrameNavigation = { action: 'allow' } | { action: 'ask'; address: string } | { action: 'deny' }

/**
 * Was ein Unterrahmen darf, etwa die gerenderte HTML-Vorschau: nur zur Adresse
 * eines gültigen Tickets in seiner aktuellen Version (`isCurrent`). `http`/`https`
 * ohne Zugangsdaten wird zur Anfrage an die Oberfläche; geöffnet wird daraus
 * nichts. Alles andere verfällt.
 */
export function frameNavigation(target: string, isCurrent: (url: string) => boolean): FrameNavigation {
  if (isCurrent(target)) return { action: 'allow' }
  const address = externalUrl(target)
  return address === undefined ? { action: 'deny' } : { action: 'ask', address }
}

/** Was eine verhinderte Navigation der Oberfläche meldet; ohne Ziel des Rahmens nichts. */
export function linkRequestOf(
  frame: { slot: PaneId; entry: string } | undefined,
  address: string
): PreviewLinkRequest | undefined {
  return frame && { slot: frame.slot, path: frame.entry, address }
}

/** Text bekommt die Adresse der gerenderten Ansicht; zu großer Text und alle anderen Arten bleiben, wie sie sind. */
export function framed(preview: FilePreview, url: string): FilePreview {
  return preview.kind === 'text' && !preview.tooLargeToRender ? { ...preview, frameUrl: url } : preview
}

/**
 * Öffnete dieser Klick ein neues Fenster? Läuft auch im Rahmen (als Text in
 * `LINK_GUARD_SCRIPT`), darum ohne Abhängigkeiten. Die rechte Taste öffnet
 * keinen Link, sondern das Kontextmenü.
 */
export function opensElsewhere(
  link: { target: string },
  baseTarget: string,
  click: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }
): boolean {
  if (click.button === 1) return true
  if (click.button !== 0) return false
  if (click.ctrlKey || click.metaKey || click.shiftKey) return true
  const target = (link.target || baseTarget).toLowerCase()
  return target !== '' && target !== '_self'
}
