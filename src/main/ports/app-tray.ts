/**
 * Port „Tray der App“ (ADR 0025, app-rahmen/78): ein Symbol im Statusbereich
 * (Windows, Linux) bzw. in der Menüleiste (macOS), solange die App läuft. Das
 * Symbol bleibt fest, ohne Farbe und Zähler; der Zustand steht nur als Wort in
 * Tooltip und Menü. Linksklick zeigt das zuletzt benutzte Fenster, Rechtsklick
 * das Menü. Die Inbox liefert ihre Einträge zu (agent-inbox/48). Die Umsetzung
 * steht in `adapters/electron/app-tray.ts`.
 */
import type { Disposable } from './disposable'

/** Ein offener Ordner: Sein Eintrag „Zeigen“ holt das Fenster der Seite nach vorn. */
interface AppTrayFolder {
  page: number
  name: string
}

/** Der Autopilot als Wort, über alle offenen Ordner: angehalten vor an vor aus. */
export type AppTrayAutopilot = 'off' | 'on' | 'paused'

/** Die Einträge der Inbox im Hintergrund: Zähler für die Zeile mit dem Status, dazu der Notstopp. */
export interface AppTrayInbox {
  roots: number
  running: number
  paused: number
}

export interface AppTrayState {
  folders: readonly AppTrayFolder[]
  autopilot: AppTrayAutopilot
  /** Fehlt, solange keine Inbox im Hintergrund zustellt. */
  inbox?: AppTrayInbox | undefined
}

export interface AppTrayActions {
  /** Linksklick: das zuletzt benutzte Fenster, sonst die Startseite. */
  showLast(): void
  /** „Zeigen“ eines Ordners. */
  show(page: number): void
  /** Notstopp der Inbox nach der Rückfrage; `false`, wenn nicht alle anhielten. */
  emergency(): Promise<boolean>
  quit(): void
}

/** Das angelegte Symbol. */
export type AppTraySymbol = Disposable & { update(state: AppTrayState): void }

/**
 * Legt das Symbol an; `undefined`, wenn das System keinen Statusbereich hat.
 * Unter Linux erst nach der Frage an den Session-DBus (app-rahmen/81), daher
 * auch als Versprechen; bis zur Antwort gilt der Tray als fehlend.
 */
export type AppTray = (actions: AppTrayActions) => AppTraySymbol | undefined | Promise<AppTraySymbol | undefined>
