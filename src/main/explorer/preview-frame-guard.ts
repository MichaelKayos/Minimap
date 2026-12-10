/**
 * Hält die Rahmen der gerenderten HTML-Vorschau bei ihrem Ticket
 * (Spec `html-vorschau` 4.3): Ein Unterrahmen eines Fensters kommt nur zur
 * Adresse eines gültigen Tickets. Will er zu einer `http`/`https`-Adresse,
 * erfährt es die Oberfläche als Anfrage; der Hauptprozess öffnet nichts.
 */
import { preview } from '../../shared/contract/preview'
import { frameNavigation, linkRequestOf } from '../../shared/preview-frame'
import { rateLimit } from '../diagnostics/rate-limit'
import { publish } from '../page/publish'
import type { Logger } from '../ports/logger'
import type { Page } from '../ports/page'
import { LINKS_PER_WINDOW } from '../windows/window-guards'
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

/**
 * Bewacht die Unterrahmen der Seite. Den Hauptrahmen übergeht er, den schützt
 * `will-navigate` (`windows.ts`). Je Seite höchstens `LINKS_PER_WINDOW`
 * Anfragen; was darüber liegt, verfällt (Plan `html-vorschau-plan.md`,
 * „Worauf die Review achtet“, Punkt 5: `location.assign` in einer Schleife).
 * In jeden geladenen Rahmen mit gültigem Ticket setzt er den Klick-Wächter,
 * damit auch ein Link in ein neues Fenster hier ankommt
 * (`preview-frame-links.ts`); dessen Ergebnis zählt nicht.
 */
export function guardPreviewFrames(
  page: FramedPage,
  tickets: Pick<PreviewTickets, 'targetOf' | 'isCurrent'>,
  { frameOf, log, now = Date.now }: FrameGuardParts
): void {
  page.on('did-frame-finish-load', (_event, isMainFrame, frameProcessId, frameRoutingId) => {
    if (isMainFrame) return
    const frame = frameOf(frameProcessId, frameRoutingId)
    if (!frame || !tickets.targetOf(frame.url)) return
    frame.executeJavaScript(LINK_GUARD_SCRIPT).then(
      () => undefined,
      (error: unknown) => log.error('Klick-Wächter der Vorschau setzen', error)
    )
  })
  const limit = rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  page.on('will-frame-navigate', (event) => {
    if (event.isMainFrame) return
    const decision = frameNavigation(event.url, tickets.isCurrent)
    if (decision.action === 'allow') return
    event.preventDefault()
    if (decision.action === 'deny') return
    const request = linkRequestOf(tickets.targetOf(event.frame?.url ?? ''), decision.address)
    if (request && limit.take(now()).allowed) publish(page, preview.linkRequested, request)
  })
}
