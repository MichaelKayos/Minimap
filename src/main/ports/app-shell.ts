/**
 * Port „Hülle der App“ (technik/123): was der Zusammenbau (`app/compose.ts`)
 * von der Laufzeit braucht, um den Hauptprozess zu starten. Eine Instanz je
 * Profil, Pfade und Angaben der App, „bereit“, IPC, Rechte der Seiten, die
 * Ereignisse des Lebenszyklus und das Thema. Fenster und Menüs gehören nicht
 * dazu: Das bleibt bei `windows.ts` und `menu.ts`.
 *
 * Was etwas anmeldet, gibt ein `Disposable` zurück; so baut `compose` alles,
 * was es angemeldet hat, wieder ab. Umgesetzt in `adapters/electron/app-shell.ts`.
 */
import type { Page } from './page'

interface Disposable {
  dispose(): void
}

export interface IpcEventLike {
  readonly sender: unknown
}

/** Der Teil von `ipcMain`, den der Router braucht (`ipc/router.ts`). */
export interface RouterIpc<Event extends IpcEventLike> {
  handle(channel: string, listener: (event: Event, ...args: unknown[]) => unknown): void
  removeHandler(channel: string): void
  on(channel: string, listener: (event: Event, ...args: unknown[]) => void): void
  removeListener(channel: string, listener: (event: Event, ...args: unknown[]) => void): void
}

/** Eine Seite, sobald sie entsteht: Ihre Ereignisse beenden ihren Bereich (`page/window-scope.ts`). */
interface CreatedPage extends Pick<Page, 'id' | 'isDestroyed'> {
  on(event: 'destroyed' | 'render-process-gone' | 'did-navigate', listener: () => void): unknown
}

/** Abbrechbar: `before-quit` und `will-quit`. */
interface QuitEvent {
  preventDefault(): void
}

/** Die Ereignisse des Lebenszyklus mit ihren Zuhörern. */
export interface AppShellEvents {
  'before-quit': (event: QuitEvent) => void
  'will-quit': (event: QuitEvent) => void
  /** Auf macOS bleibt die App danach im Dock. */
  'window-all-closed': () => void
  /** Erst nach „bereit“ anmelden. */
  activate: () => void
  /** Ein zweiter Start mit demselben Profil; er selbst endet sofort. */
  'second-instance': () => void
  'web-contents-created': (event: unknown, page: CreatedPage) => void
  /** Ein Fenster der App kommt nach vorn; das Menü schaltet danach seine Einträge (`menu.ts`). */
  'browser-window-focus': () => void
}

/** Die Antwort auf eine Anfrage an ein eigenes Schema; ohne `body` leer. */
export interface SchemeResponse {
  status: number
  headers?: Readonly<Record<string, string>>
  body?: Uint8Array
}

/** Ordner und Angaben der App, wie `initAppFiles` sie braucht. */
interface AppShellInfo {
  userData: string
  logs: string
  /** Der Ordner der App selbst, etwa für `build/icon.png` beim Entwickeln. */
  appPath: string
  version: string
  packaged: boolean
  /** Die Version der Laufzeit, die „Über Minimap“ nennt. */
  runtime: string
}

/** `IpcEvent`: was ein Absender über IPC mitschickt; der Zusammenbau prüft es (`ipc/sender.ts`). */
export interface AppShell<IpcEvent extends IpcEventLike = IpcEventLike> {
  /** Unter Windows: Taskleiste und Blinken gehören zu diesem Programm. Vor jedem Fenster. */
  setAppUserModelId(id: string): void
  /** `false`: Mit diesem Profil läuft schon eine Instanz. */
  requestSingleInstance(): boolean
  info(): AppShellInfo
  whenReady(): Promise<void>
  isReady(): boolean
  readonly ipc: RouterIpc<IpcEvent>
  /**
   * Rechte der Seiten, erst nach „bereit“: `allows` entscheidet jede Anfrage,
   * eine stille Abfrage bekommt immer nein. Nach dem Abbau gilt für alles nein.
   */
  restrictPermissions(allows: (permission: string) => boolean): Disposable
  on<E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): Disposable
  /**
   * Beantwortet Anfragen an ein eigenes Schema der Standard-Session, erst nach
   * „bereit“; `respond` bekommt die Adresse. Ohne Sonderrechte für das Schema.
   * Nach dem Abbau antwortet niemand mehr.
   */
  handleScheme(scheme: string, respond: (url: string) => Promise<SchemeResponse>): Disposable
  /** Die Oberfläche ist dunkel, unabhängig vom System. */
  useDarkTheme(): void
  /** Nur über den Ablauf zum Beenden (`app/quit-flow.ts`). */
  quit(): void
  /** Endet sofort, ohne `before-quit` und ohne Rückfrage. */
  exit(code: number): void
}
