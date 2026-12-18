/**
 * Port „Fenster-Register“ (architecture/61): welche Seiten offen sind, was sie
 * zeigen, und die wenigen Dinge, die der Hauptprozess an ihrem Fenster tut.
 * Heraus kommen nur `WindowConnection` und JSON, nie ein Fenster-Objekt; Fenster gelten
 * nach der Nummer ihrer Seite (`pageId`), die Umgebung einer Verbindung nach
 * ihrer Kennung (architecture/112). Fenster anlegen und Menüs zeigen gehört nicht
 * dazu: Das sind die Ports `app-windows.ts` und `menu-host.ts` (architecture/93).
 * Umgesetzt in `windows/windows.ts` über den Port `WindowHost`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Environment } from '../../shared/environment'
import type { Session } from '../../shared/session'
import type { Connection, WindowConnection } from './connection'

/** Eine offene Umgebung: Ihr Pfad ist beim Öffnen aufgelöst (`open-environment.ts`). */
export interface OpenEnvironment extends Environment {
  path: AbsolutePath
}

/** Die Seite eines offenen Umgebungs-Fensters mit ihrer Umgebung. */
interface EnvironmentPage {
  environment: OpenEnvironment
  page: WindowConnection
}

/** Zustimmung zum Schließen. Erst nach allen Rückfragen darf das Fenster Aufträge stoppen. */
export type ClosePermission = true | { stop(): Promise<void | boolean> }

export interface WindowRegistry {
  /**
   * Die Umgebung, die das Fenster der Verbindung zeigt, nach ihrer Kennung.
   * `null`: die Startseite, kein Fenster der App oder eine Verbindung ohne Fenster.
   */
  environmentOf(connection: Pick<Connection, 'id'>): OpenEnvironment | null
  /** Die Seite im Fenster mit dem Fokus. `null`: Kein Fenster der App hat ihn. */
  focusedPage(): WindowConnection | null
  /** Das Fenster der Seite nach vorn. Ohne offenes Fenster geschieht nichts. */
  focusPage(pageId: number): void
  /**
   * Ob das Fenster der Seite zu sehen ist: offen, nicht verborgen (Tray), nicht
   * minimiert. Die Seite selbst weiß das nicht: Ohne Bremse im Hintergrund
   * (app-rahmen/79) bleibt sie für die Page Visibility API immer sichtbar.
   */
  pageShown(pageId: number): boolean
  /** Die Seiten aller offenen Fenster. */
  pages(): WindowConnection[]
  /** Die Seiten der offenen Umgebungs-Fenster, mit ihrer Umgebung. */
  environmentPages(): EnvironmentPage[]
  /** `null`, wenn das Fenster mit der Startseite nicht offen ist. */
  startPage(): WindowConnection | null
  /**
   * Schließt das Fenster der Seite. Mit `permission` fragt es nicht
   * noch einmal nach Shells und Aufträgen. Ein Wechsel der
   * Umgebung hat das vor dem Öffnen getan (terminal/44, Entscheidung 18).
   */
  closePage(pageId: number, permission?: ClosePermission): void
  /** Fortschritt in Taskleiste und Titel des Fensters, etwa beim Beenden. `undefined` nimmt ihn weg. */
  setProgress(pageId: number, text: string | undefined): void
  /** Zeigt am Fenster und an der App, welche Sessions der Umgebung dich brauchen. */
  showAttention(pageId: number, name: string, sessions: readonly Session[]): void
  /**
   * Meldet, was in einer Erweiterung auf dich wartet (Inbox: offene Aktionen), nach dem kanonischen Umgebungsordner;
   * es zählt im Titel und im Dock wie wartende Sessions (erweiterungen/08).
   */
  showPluginAttention?(root: AbsolutePath, ids: readonly string[]): void
}
