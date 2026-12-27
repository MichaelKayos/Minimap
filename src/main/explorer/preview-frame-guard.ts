/**
 * Hält die Rahmen der gerenderten HTML-Vorschau bei ihrem Ticket
 * (Spec `html-vorschau` 4.3): Ein Unterrahmen eines Fensters kommt nur zur
 * Adresse eines gültigen Tickets. Will er zu einer `http`/`https`-Adresse,
 * erfährt es die Oberfläche als Anfrage; der Hauptprozess öffnet nichts.
 */
import { preview } from '../../shared/contract/preview'
import { frameNavigation, linkRequestOf } from '../../shared/preview-frame'
import { rateLimit } from '../diagnostics'
import { publish } from '../page/publish'
import type { AppShell, CreatedPage } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import { LINKS_PER_WINDOW } from '../windows'
import { LINK_GUARD_SCRIPT } from './preview-frame-links'
import type { PreviewTickets } from './preview-tickets'

/** Eine Seite, deren Rahmen der Wächter bewacht, als Verbindung ihres Fensters (architecture/112). */
export type FramedPage = Pick<CreatedPage, 'id' | 'kind' | 'pageId' | 'isClosed' | 'send' | 'on'>

/** Die Hülle der App, soweit der Wächter sie braucht: `on` gibt den Abbau des Zuhörers zurück. */
interface FramedApp extends Pick<AppShell, 'frameOf'> {
  on(event: 'web-contents-created', listener: (event: unknown, page: FramedPage) => void): Disposable
}

/** Was der Wächter außer der Hülle braucht. */
interface FrameGuardParts {
  tickets: Pick<PreviewTickets, 'targetOf' | 'isCurrent'>
  log: Pick<Logger, 'error'>
  now?: () => number
  /** Gäste des Studios haben keine Vorschau; ihre Rahmen regelt ihre Quellpolicy (S9). */
  isGuest?: (page: FramedPage) => boolean
}

/**
 * Bewacht die Rahmen jeder Seite, sobald sie entsteht, wie `guardEveryPage` die
 * Seite selbst (`page/page-guards.ts`, security/07).
 */
export function guardPreviewFrames(app: FramedApp, parts: FrameGuardParts): Disposable {
  return app.on('web-contents-created', (_event, page) => guardFramesOf(page, app, parts))
}

/**
 * Bewacht die Unterrahmen der Seite. Den Hauptrahmen übergeht er, den schützt
 * `will-navigate` (`page/page-guards.ts`). Je Seite höchstens `LINKS_PER_WINDOW`
 * Anfragen; was darüber liegt, verfällt (Plan `html-vorschau-plan.md`,
 * „Worauf die Review achtet“, Punkt 5: `location.assign` in einer Schleife).
 * In jeden geladenen Rahmen mit gültigem Ticket setzt er den Klick-Wächter,
 * damit auch ein Link in ein neues Fenster hier ankommt
 * (`preview-frame-links.ts`); dessen Ergebnis zählt nicht.
 */
function guardFramesOf(
  page: FramedPage,
  { frameOf }: Pick<AppShell, 'frameOf'>,
  { tickets, log, now = Date.now, isGuest = () => false }: FrameGuardParts
): void {
  page.on('did-frame-finish-load', (_event, isMainFrame, frameProcessId, frameRoutingId) => {
    if (isMainFrame || isGuest(page)) return
    const frame = frameOf(frameProcessId, frameRoutingId)
    if (!frame || !tickets.targetOf(frame.url)) return
    frame.executeJavaScript(LINK_GUARD_SCRIPT).then(
      () => undefined,
      (error: unknown) => log.error('Klick-Wächter der Vorschau setzen', error)
    )
  })
  const limit = rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  page.on('will-frame-navigate', (event) => {
    if (event.isMainFrame || isGuest(page)) return
    const decision = frameNavigation(event.url, tickets.isCurrent)
    if (decision.action === 'allow') return
    event.preventDefault()
    if (decision.action === 'deny') return
    const request = linkRequestOf(tickets.targetOf(event.frame?.url ?? ''), decision.address)
    if (request && limit.take(now()).allowed) publish(page, preview.linkRequested, request)
  })
}
