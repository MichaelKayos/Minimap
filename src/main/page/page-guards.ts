/**
 * Was keine Seite darf: weg von ihrer Seite, ein neues Fenster öffnen oder ein
 * `webview` einbetten (A2, A12). Der Schutz steht an einer Stelle, bei
 * `web-contents-created` (security/07): So gilt er für jede Seite des Prozesses,
 * auch für eine, die nicht über `createWindows` entstand. Ohne Import von
 * Electron, damit er sich an einer falschen Hülle prüfen lässt.
 */
import type { CreatedPage } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'

/**
 * Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
 * einer Vorschau. Neu laden darf die Seite sich selbst.
 */
export function mayNavigate(target: string, current: string): boolean {
  return target === current
}

/** Keine Seite öffnet ein weiteres Fenster; Links gehen über `app.openExternal`. */
export function denyWindowOpen(): { action: 'deny' } {
  return { action: 'deny' }
}

/** Was der Schutz von einer Seite braucht, aus dem Port abgeleitet. Die Seite von Electron passt (`adapters/electron/window-connection.ts`). */
export type GuardedPage = Pick<CreatedPage, 'id' | 'pageId' | 'getURL' | 'setWindowOpenHandler' | 'on'>

/** Die Hülle der App, soweit der Schutz sie braucht: `on` gibt den Abbau des Zuhörers zurück. */
interface GuardedApp {
  on(event: 'web-contents-created', listener: (event: unknown, page: GuardedPage) => void): Disposable
}

/** Ein Gast irgendeines Hosts (Studio, Erweiterungen wie die Interaktionsseiten): Seine Policy setzt der Host (S9). */
export const anyGuest =
  <P>(...hosts: { isGuest(page: P): boolean }[]) =>
  (page: P): boolean =>
    hosts.some((host) => host.isGuest(page))

/**
 * Schützt jede Seite, sobald sie entsteht. Ein Gast des Studios (`isGuest`) darf
 * navigieren: Seine Quellpolicy setzt der Browser-Host (S9, Ticket 11). Gefragt
 * wird erst beim Ereignis, weil `web-contents-created` schon im Konstruktor der
 * View kommt, bevor der Host den Gast kennt.
 */
export function guardEveryPage(app: GuardedApp, isGuest: (page: GuardedPage) => boolean = () => false): Disposable {
  return app.on('web-contents-created', (_event, page) => {
    page.on('will-navigate', (event) => {
      if (!isGuest(page) && !mayNavigate(event.url, page.getURL())) event.preventDefault()
    })
    page.setWindowOpenHandler(denyWindowOpen)
    // Die App bettet nie eine fremde Seite ein.
    page.on('will-attach-webview', (event) => event.preventDefault())
  })
}
