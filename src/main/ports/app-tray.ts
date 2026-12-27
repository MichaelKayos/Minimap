/**
 * Port „Tray der App“ (ADR 0025, app-rahmen/78): ein Symbol im Statusbereich
 * (Windows, Linux) bzw. in der Menüleiste (macOS), solange die App läuft. Das
 * Symbol bleibt fest, ohne Farbe und Zähler; der Zustand steht nur als Wort in
 * Tooltip und Menü. Linksklick zeigt das zuletzt benutzte Fenster, Rechtsklick
 * das Menü. Erweiterungen liefern je einen Abschnitt zu (erweiterungen/05; die Inbox:
 * agent-inbox/48), mit fertigen Texten aus ihrem Katalog. Die Umsetzung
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

/**
 * Ein Abschnitt einer Erweiterung im Menü (erweiterungen/05): ihr Zustand als Wort, dazu höchstens ein Eintrag,
 * der nach einer Rückfrage etwas tut (Inbox: Notstopp). Abbrechen ist vorgewählt.
 */
export interface AppTraySection {
  status: string
  action?: {
    label: string
    confirm: { message: string; cancel: string; confirm: string }
    /** Titel und Satz, wenn `run` nicht gelang. */
    failure: { title: string; message: string }
    /** `false`, wenn es nicht gelang. */
    run(): Promise<boolean>
  }
}

export interface AppTrayState {
  folders: readonly AppTrayFolder[]
  autopilot: AppTrayAutopilot
  /** Die Abschnitte der Erweiterungen, in der Folge ihrer Liste; leer ohne. */
  sections: readonly AppTraySection[]
}

export interface AppTrayActions {
  /** Linksklick: das zuletzt benutzte Fenster, sonst die Startseite. */
  showLast(): void
  /** „Zeigen“ eines Ordners. */
  show(page: number): void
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
