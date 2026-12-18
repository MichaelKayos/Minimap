/**
 * Port „Hülle der App“ (architecture/64): was der Zusammenbau (`app/compose.ts`)
 * von der Laufzeit braucht, um den Hauptprozess zu starten. Eine Instanz je
 * Profil, Pfade und Angaben der App, „bereit“, IPC, Rechte der Seiten, die
 * Ereignisse des Lebenszyklus, das Thema, die Sprachen und die Bildschirme des Systems. Fenster und
 * Menüs gehören nicht dazu: Das sind die Ports `app-windows.ts` und `menu-host.ts`.
 *
 * Was etwas anmeldet, gibt ein `Disposable` zurück; so baut `compose` alles,
 * was es angemeldet hat, wieder ab. Umgesetzt in `adapters/electron/app-shell.ts`.
 */
import type { Rectangle } from './app-windows'
import type { Disposable } from './disposable'
import type { Connection, WindowConnection } from './connection'

/** Ein Ereignis über IPC: Absender ist eine Verbindung (architecture/112). */
export interface IpcEventLike {
  readonly sender: Connection
}

/** Der Teil von `ipcMain`, den der Router braucht (`ipc/router.ts`). */
export interface RouterIpc<Event extends IpcEventLike> {
  handle(channel: string, listener: (event: Event, ...args: unknown[]) => unknown): void
  removeHandler(channel: string): void
  on(channel: string, listener: (event: Event, ...args: unknown[]) => void): void
  removeListener(channel: string, listener: (event: Event, ...args: unknown[]) => void): void
}

/**
 * Eine Seite, sobald sie entsteht, als Verbindung eines Fensters: Ihre
 * Ereignisse beenden ihren Bereich (`page/connection-scope.ts`), und der Schutz
 * jeder Seite hängt sich an (`page/page-guards.ts`).
 */
export interface CreatedPage extends Pick<WindowConnection, 'id' | 'kind' | 'pageId' | 'isClosed' | 'send'> {
  on(event: 'destroyed' | 'render-process-gone' | 'did-navigate', listener: () => void): unknown
  on(event: 'will-navigate', listener: (event: PreventableEvent & { url: string }) => void): unknown
  on(event: 'will-attach-webview', listener: (event: PreventableEvent) => void): unknown
  /** Ein Rahmen der Seite will woanders hin, auch der Hauptrahmen. */
  on(event: 'will-frame-navigate', listener: (event: FrameNavigationEvent) => void): unknown
  /** Ein Rahmen hat geladen; mit den Kennungen findet ihn `AppShell.frameOf`. */
  on(
    event: 'did-frame-finish-load',
    listener: (event: unknown, isMainFrame: boolean, frameProcessId: number, frameRoutingId: number) => void
  ): unknown
  getURL(): string
  setWindowOpenHandler(handler: () => { action: 'deny' }): void
}

interface PreventableEvent {
  preventDefault(): void
}

/** Wohin ein Rahmen will (`will-frame-navigate`). */
export interface FrameNavigationEvent extends PreventableEvent {
  url: string
  isMainFrame: boolean
  /** Der Rahmen, der navigiert, mit seiner Adresse vor der Navigation. */
  frame: { url: string } | null
}

/** Ein geladener Rahmen einer Seite. */
interface LoadedFrame {
  url: string
  executeJavaScript(code: string): Promise<unknown>
}

/** Abbrechbar: `before-quit`, `will-quit` und `query-session-end`. */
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
  /**
   * Nur Windows: Das System will die Sitzung beenden (Abmelden, Herunterfahren,
   * Neustart). Anhalten hält die Sitzung an. Electron meldet es je Fenster, also
   * auch mehrmals; ohne Fenster gar nicht.
   */
  'query-session-end': (event: QuitEvent) => void
  /** Nur Windows: Die Sitzung endet jetzt, nichts hält sie mehr an. Je Fenster, also auch mehrmals. */
  'session-end': () => void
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
  /** Der Rahmen zu den Kennungen aus `did-frame-finish-load`; `null`: Es gibt ihn nicht mehr. */
  frameOf(processId: number, routingId: number): LoadedFrame | null
  /** Die Oberfläche ist dunkel, unabhängig vom System. */
  useDarkTheme(): void
  /** Die Sprachen des Systems, die bevorzugte zuerst; erst nach „bereit“ verlässlich (`src/main/i18n/index.ts`). */
  preferredLanguages(): readonly string[]
  /** Die Arbeitsflächen aller Bildschirme, ohne Taskleiste und Dock; erst nach „bereit“ (`windows/window-state-store.ts`). */
  workAreas(): Rectangle[]
  /** Nur über den Ablauf zum Beenden (`app/quit-flow.ts`). */
  quit(): void
  /** Endet sofort, ohne `before-quit` und ohne Rückfrage. */
  exit(code: number): void
}
