/**
 * Port „Fenster“ (architecture/93): die nativen Fenster der App, wie die Funktion
 * `windows/windows.ts` sie braucht. Ein Fenster gilt nach der Nummer seiner Seite
 * (`pageId`); heraus gehen nur `WindowConnection`, Zahlen und Text. Was ein Fenster beim Anlegen von
 * selbst tut (Rahmen, Schutz vor Navigation und neuen Fenstern, Laden der Seite),
 * gehört zur Umsetzung in `adapters/electron/windows.ts`.
 */
import type { WindowConnection } from './connection'

/** Lage und Größe in Pixeln des Bildschirms. */
export interface Rectangle {
  x: number
  y: number
  width: number
  height: number
}

/** Wie ein Fenster aufgeht (`windows/window-state.ts` entscheidet). */
export interface WindowState {
  /** Ohne Lage stellt das System das Fenster in die Mitte. */
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

/** Die Schritte des Zooms wie bei den Rollen von Electron: halbe Stufen, „Originalgröße“ auf 0. */
export type ZoomStep = 'in' | 'out' | 'reset'

/** Die Seite eines Fensters, mit dem, was ihr Zustand braucht (`page/page-health.ts`). */
export interface WindowPage extends WindowConnection {
  on(
    event: 'render-process-gone',
    listener: (event: unknown, details: { reason: string; exitCode: number }) => void
  ): unknown
  on(
    event: 'did-fail-load',
    listener: (
      event: unknown,
      errorCode: number,
      errorDescription: string,
      validatedURL: string,
      isMainFrame: boolean
    ) => void
  ): unknown
  on(event: 'unresponsive' | 'responsive', listener: () => void): unknown
  reload(): void
}

/** Ein offenes Fenster der App. */
export interface AppWindow {
  readonly page: WindowPage
  isDestroyed(): boolean
  isFocused(): boolean
  getTitle(): string
  setTitle(title: string): void
  /** Wiederherstellen, zeigen, Fokus. */
  bringToFront(): void
  /** Schließt; das Fenster meldet vorher `close`. */
  close(): void
  /** Verbirgt das Fenster, ohne es zu schließen; Seite und Terminals laufen weiter (ADR 0025). */
  hide(): void
  /** Verborgen oder nicht; ein minimiertes Fenster gilt als sichtbar. */
  isVisible(): boolean
  isMinimized(): boolean
  /** Fortschritt in der Taskleiste: unbestimmt an oder aus. */
  setBusy(busy: boolean): void
  /** Blinken in der Taskleiste, unter Linux der Dringlichkeits-Hinweis. */
  flashFrame(flag: boolean): void
  /** Punkt auf dem Symbol in der Taskleiste (Windows) mit Beschreibung; `null` nimmt ihn weg. */
  setAttentionDot(description: string | null): void
  /** Lage und Größe ohne Maximieren. */
  getNormalBounds(): Rectangle
  isMaximized(): boolean
  /** Vor dem Schließen; `preventDefault` hält das Fenster offen. */
  on(event: 'close', listener: (event: { preventDefault(): void }) => void): void
  on(event: 'closed' | 'focus', listener: () => void): void
}

/** Was ein neues Fenster mitbekommt. */
interface OpenWindow {
  title: string
  state: WindowState
  /** Kleiner geht das Fenster nicht. */
  minimum: { width: number; height: number }
  /** Die Sprache der Seite schon beim ersten Bild. */
  language: string
  /** Das Symbol am Fenster, nur beim Entwickeln (`windows.ts` entscheidet). */
  icon?: string
}

export interface WindowHost {
  /** Öffnet ein Fenster mit der Seite der App. */
  open(options: OpenWindow): AppWindow
  /** Alle offenen Fenster, ohne zerstörte. */
  all(): AppWindow[]
  /** Das Fenster mit dem Fokus. `null`: Kein Fenster der App hat ihn. */
  focused(): AppWindow | null
  /** Das offene Fenster der Seite, gefunden über ihre Nummer (`pageId`). */
  ofPage(page: Pick<WindowConnection, 'pageId'>): AppWindow | null
  /** Zeigt dieser Rahmen die Seite der App? Andere Seiten dürfen nichts anfragen (A12). */
  isAppPage(url: string): boolean
  /** Zoomt die Seite; die Fensterknöpfe aller Fenster gehen mit (app-rahmen/28). */
  zoom(page: Pick<WindowConnection, 'pageId'>, step: ZoomStep): void
  /** Öffnet die Entwicklerwerkzeuge der Seite; im Paket nur über das Menü „Diagnose“ (security/07). */
  openDevTools(page: Pick<WindowConnection, 'pageId'>): void
  /** Plakette am Dock (leer: keine) und einmal Springen. Nur wo es ein Dock gibt (macOS). */
  setDock(badge: string, bounce: boolean): void
}
