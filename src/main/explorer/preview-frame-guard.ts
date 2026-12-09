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
import type { Page } from '../ports/page'
import { frameNavigation, LINKS_PER_WINDOW } from '../windows/window-guards'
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
}

/** Was eine verhinderte Navigation der Oberfläche meldet; `undefined`: nichts. */
export function linkRequestOf(tickets: Pick<PreviewTickets, 'targetOf'>, frameUrl: string, address: string): PreviewLinkRequest | undefined {
  // Nach einem Sprung in der Seite trägt der Rahmen `#abschnitt` an seiner Adresse.
  const ticket = ticketOf(frameUrl.split('#')[0] ?? '')
  const target = ticket === undefined ? undefined : tickets.targetOf(ticket)
  return target && { slot: target.slot, path: target.entry, address }
}

/**
 * Bewacht die Unterrahmen der Seite. Den Hauptrahmen übergeht er, den schützt
 * `will-navigate` (`windows.ts`). Je Seite höchstens `LINKS_PER_WINDOW`
 * Anfragen; was darüber liegt, verfällt (Review 5).
 */
export function guardPreviewFrames(page: FramedPage, tickets: Pick<PreviewTickets, 'targetOf'>, now: () => number = Date.now): void {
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
