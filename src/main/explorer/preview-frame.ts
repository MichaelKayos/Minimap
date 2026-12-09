/**
 * Liefert eine HTML-Datei der Umgebung für die gerenderte Vorschau aus, über
 * das eigene Schema `minimap-preview:` (Spec `html-vorschau` 4.1). Die Adresse
 * trägt nur ein Ticket (`preview-tickets.ts`); gelesen wird mit denselben
 * Prüfungen wie in `readPreview` (Ziel in der Umgebung, kein Verweis nach außen).
 * Alles andere bekommt 404 ohne Inhalt.
 */
import { PREVIEW_HTML_BYTES, type FilePreview } from '../../shared/explorer'
import { isHtmlFile, PREVIEW_SCHEME, ticketOf } from '../../shared/preview-frame'
import type { AppShell } from '../ports/app-shell'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Disposable } from '../page/window-scope'
import type { PreviewTickets } from './preview-tickets'

/** Die CSP der Antwort, wörtlich aus dem Plan: Skripte ja, Netz, Rahmen und Formulare nein. */
export const FRAME_CSP =
  "sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'"

const FRAME_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': FRAME_CSP,
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'X-DNS-Prefetch-Control': 'off'
}

/** Die Bytes einer `.html`/`.htm`-Datei der Umgebung bis `PREVIEW_HTML_BYTES`, sonst nichts. */
export async function readFrameDocument(files: EnvironmentFiles, environmentPath: string, entry: unknown): Promise<Uint8Array | undefined> {
  if (typeof entry !== 'string' || !isHtmlFile(entry)) return undefined
  const read = await files.readBytes(environmentPath, entry, PREVIEW_HTML_BYTES)
  return 'reason' in read ? undefined : read.data
}

/** Die Antwort auf eine Adresse des Schemas: die Datei des Tickets oder 404 ohne Inhalt. */
export async function frameResponse(files: EnvironmentFiles, tickets: Pick<PreviewTickets, 'targetOf'>, url: string): Promise<Response> {
  const ticket = ticketOf(url)
  const target = ticket === undefined ? undefined : tickets.targetOf(ticket)
  const data = target && (await readFrameDocument(files, target.environmentPath, target.entry))
  // Eine Kopie: `Response` nimmt nur Bytes mit eigenem `ArrayBuffer`.
  return data ? new Response(new Uint8Array(data), { status: 200, headers: FRAME_HEADERS }) : new Response(null, { status: 404 })
}

/** Text bekommt die Adresse der gerenderten Ansicht; zu großer Text und alle anderen Arten bleiben, wie sie sind. */
export function framed(preview: FilePreview, url: string): FilePreview {
  return preview.kind === 'text' && !preview.tooLargeToRender ? { ...preview, frameUrl: url } : preview
}

/** Meldet das Schema bei der Hülle an; der Abbau meldet es ab. */
export function handlePreviewScheme(shell: Pick<AppShell, 'handleScheme'>, files: EnvironmentFiles, tickets: Pick<PreviewTickets, 'targetOf'>): Disposable {
  return shell.handleScheme(PREVIEW_SCHEME, (url) => frameResponse(files, tickets, url))
}
