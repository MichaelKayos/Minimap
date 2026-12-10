/**
 * Was keine Seite darf: weg von ihrer Seite, ein neues Fenster öffnen oder ein
 * `webview` einbetten (A2, A12). Der Schutz steht an einer Stelle, bei
 * `web-contents-created` (technik/182): So gilt er für jede Seite des Prozesses,
 * auch für eine, die nicht über `createWindows` entstand. Ohne Import von
 * Electron, damit er sich an einer falschen Hülle prüfen lässt.
 */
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

interface Preventable {
  preventDefault(): void
}

/** Was der Schutz von einer Seite braucht. `WebContents` passt. */
export interface GuardedPage {
  getURL(): string
  setWindowOpenHandler(handler: () => { action: 'deny' }): void
  on(event: 'will-navigate', listener: (event: Preventable & { url: string }) => void): unknown
  on(event: 'will-attach-webview', listener: (event: Preventable) => void): unknown
}

/** Die Hülle der App, soweit der Schutz sie braucht: `on` gibt den Abbau des Zuhörers zurück. */
interface GuardedApp {
  on(event: 'web-contents-created', listener: (event: unknown, page: GuardedPage) => void): Disposable
}

/** Schützt jede Seite, sobald sie entsteht. */
export function guardEveryPage(app: GuardedApp): Disposable {
  return app.on('web-contents-created', (_event, page) => {
    page.on('will-navigate', (event) => {
      if (!mayNavigate(event.url, page.getURL())) event.preventDefault()
    })
    page.setWindowOpenHandler(denyWindowOpen)
    // Die App bettet nie eine fremde Seite ein.
    page.on('will-attach-webview', (event) => event.preventDefault())
  })
}
