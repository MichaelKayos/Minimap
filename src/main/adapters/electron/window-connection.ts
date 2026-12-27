/**
 * Die Seite eines Fensters als Verbindung (architecture/112, ADR 0024): Hier,
 * und nur hier, wird aus `WebContents` eine `WindowConnection`. Jede Seite hat
 * genau eine Hülle; dieselbe Seite bleibt dasselbe Objekt, ob sie über IPC
 * (`app-shell.ts`), aus `web-contents-created` oder aus dem Fenster
 * (`windows.ts`) kommt. Abos und Terminals vergleichen ihren Absender auch nach
 * Objekt. Die Hülle trägt, was die Ports von einer Seite brauchen: die
 * Verbindung, ihre Ereignisse, Adresse, Neuladen und den Hauptrahmen für die
 * Prüfung des Absenders (`ipc/sender.ts`).
 */
import type { CreatedPage } from '../../ports/app-shell'
import type { WindowPage } from '../../ports/app-windows'
import { windowConnectionId } from '../../ports/connection'

/** Was die Hülle von `WebContents` braucht; `WebContents` passt ohne Hülle. */
export interface PageContents extends NodeJS.EventEmitter {
  readonly id: number
  readonly mainFrame: unknown
  send(channel: string, ...args: unknown[]): void
  isDestroyed(): boolean
  isCrashed(): boolean
  isLoading(): boolean
  getURL(): string
  setWindowOpenHandler(handler: () => { action: 'deny' }): void
  reload(): void
}

/** Die Seite, wie die Ports sie sehen. */
export type ElectronPage = CreatedPage & WindowPage & { readonly mainFrame: unknown }

/** Je Seite eine Hülle; sie geht mit der Seite. */
const pages = new WeakMap<PageContents, ElectronPage>()

/** Die Verbindung der Seite `contents`, für dieselbe Seite immer dasselbe Objekt. */
export function pageOf(contents: PageContents): ElectronPage {
  const known = pages.get(contents)
  if (known) return known
  const page = wrap(contents)
  pages.set(contents, page)
  return page
}

function wrap(contents: PageContents): ElectronPage {
  // Die Überladungen der Ports kennen je ein Ereignis; der Emitter nimmt jedes.
  const emitter: NodeJS.EventEmitter = contents
  return {
    id: windowConnectionId(contents.id),
    kind: 'window',
    pageId: contents.id,
    send: (channel, value) => contents.send(channel, value),
    isClosed: () => contents.isDestroyed(),
    isCrashed: () => contents.isCrashed(),
    isLoading: () => contents.isLoading(),
    get mainFrame() {
      return contents.mainFrame
    },
    getURL: () => contents.getURL(),
    setWindowOpenHandler: (handler) => contents.setWindowOpenHandler(handler),
    reload: () => contents.reload(),
    on: (event: string, listener: Parameters<NodeJS.EventEmitter['on']>[1]) => emitter.on(event, listener)
  }
}
