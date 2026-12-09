/**
 * Hält die Rahmen der gerenderten HTML-Vorschau bei ihrem Ticket
 * (Spec `html-vorschau` 4.3): Ein Unterrahmen eines Fensters kommt nur zur
 * Adresse eines gültigen Tickets. Will er zu einer `http`/`https`-Adresse,
 * erfährt es die Oberfläche als Anfrage; der Hauptprozess öffnet nichts.
 */
import type { PreviewLinkRequest } from '../../shared/explorer'
import { preview } from '../../shared/contract/preview'
import { ticketOf } from '../../shared/preview-frame'
import { rateLimit } from '../diagnostics/rate-limit'
import { publish } from '../page/publish'
import type { Logger } from '../ports/logger'
import type { Page } from '../ports/page'
import { frameNavigation, LINKS_PER_WINDOW } from '../windows/window-guards'
import { LINK_GUARD_SCRIPT } from './preview-frame-links'
import type { PreviewTickets } from './preview-tickets'

/** Was der Wächter von `will-frame-navigate` liest; `WebContents` liefert es. */
export interface FrameNavigationEvent {
  /** Wohin der Rahmen will. */
  url: string
  isMainFrame: boolean
  /** Der Rahmen, der navigiert, mit seiner Adresse vor der Navigation. */
  frame: { url: string } | null
  preventDefault(): void
}

/** Eine Seite, deren Rahmen der Wächter bewacht. `WebContents` erfüllt das ohne Hülle. */
interface FramedPage extends Pick<Page, 'send'> {
  on(event: 'will-frame-navigate', listener: (event: FrameNavigationEvent) => void): unknown
  on(event: 'did-frame-finish-load', listener: (event: unknown, isMainFrame: boolean, frameProcessId: number, frameRoutingId: number) => void): unknown
}

/** Ein Rahmen, wie `webFrameMain.fromId` ihn liefert. */
interface LoadedFrame {
  url: string
  executeJavaScript(code: string): Promise<unknown>
}

/** Was der Wächter außer der Seite braucht. */
interface FrameGuardParts {
  /** Der Rahmen zu den Kennungen aus `did-frame-finish-load`; im Fenster `webFrameMain.fromId`. */
  frameOf(frameProcessId: number, frameRoutingId: number): LoadedFrame | null | undefined
  log: Pick<Logger, 'error'>
  now?: () => number
}

/** Das Ziel des Tickets, das der Rahmen an seiner Adresse trägt; `undefined`: kein gültiges. */
function targetOfFrame(tickets: Pick<PreviewTickets, 'targetOf'>, frameUrl: string) {
  // Nach einem Sprung in der Seite trägt der Rahmen `#abschnitt` an seiner Adresse.
  const ticket = ticketOf(frameUrl.split('#')[0] ?? '')
  return ticket === undefined ? undefined : tickets.targetOf(ticket)
}

/** Was eine verhinderte Navigation der Oberfläche meldet; `undefined`: nichts. */
export function linkRequestOf(tickets: Pick<PreviewTickets, 'targetOf'>, frameUrl: string, address: string): PreviewLinkRequest | undefined {
  const target = targetOfFrame(tickets, frameUrl)
  return target && { slot: target.slot, path: target.entry, address }
}

/**
 * Bewacht die Unterrahmen der Seite. Den Hauptrahmen übergeht er, den schützt
 * `will-navigate` (`windows.ts`). Je Seite höchstens `LINKS_PER_WINDOW`
 * Anfragen; was darüber liegt, verfällt (Review 5). In jeden geladenen Rahmen
 * mit gültigem Ticket setzt er den Klick-Wächter, damit auch ein Link in ein
 * neues Fenster hier ankommt (`preview-frame-links.ts`).
 */
export function guardPreviewFrames(
  page: FramedPage,
  tickets: Pick<PreviewTickets, 'targetOf'>,
  { frameOf, log, now = Date.now }: FrameGuardParts
): void {
  page.on('did-frame-finish-load', (_event, isMainFrame, frameProcessId, frameRoutingId) => {
    if (isMainFrame) return
    const frame = frameOf(frameProcessId, frameRoutingId)
    if (!frame || !targetOfFrame(tickets, frame.url)) return
    frame.executeJavaScript(LINK_GUARD_SCRIPT).catch((error: unknown) => log.error('Klick-Wächter der Vorschau setzen', error))
  })
  const limit = rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  page.on('will-frame-navigate', (event) => {
    if (event.isMainFrame) return
    const decision = frameNavigation(event.url, (ticket) => tickets.targetOf(ticket) !== undefined)
    if (decision.action === 'allow') return
    event.preventDefault()
    if (decision.action === 'deny') return
    const request = linkRequestOf(tickets, event.frame?.url ?? '', decision.address)
    if (request && limit.take(now()).allowed) publish(page, preview.linkRequested, request)
  })
}
