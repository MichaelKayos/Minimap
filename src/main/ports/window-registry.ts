/**
 * Port „Fenster-Register“ (technik/118): welche Seiten offen sind, was sie
 * zeigen, und die wenigen Dinge, die der Hauptprozess an ihrem Fenster tut.
 * Heraus kommen nur `Page` und JSON, nie ein Fenster-Objekt; Fenster gelten
 * nach der `id` ihrer Seite. Fenster anlegen und Menüs zeigen gehört nicht
 * dazu: Das sind die Ports `app-windows.ts` und `menu-host.ts` (technik/169).
 * Umgesetzt in `windows/windows.ts` über den Port `WindowHost`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Environment } from '../../shared/environment'
import type { Session } from '../../shared/session'
import type { Page } from './page'

/** Eine offene Umgebung: Ihr Pfad ist beim Öffnen aufgelöst (`open-environment.ts`). */
export interface OpenEnvironment extends Environment {
  path: AbsolutePath
}

/** Die Seite eines offenen Umgebungs-Fensters mit ihrer Umgebung. */
interface EnvironmentPage {
  environment: OpenEnvironment
  page: Page
}

export interface WindowRegistry {
  /** Die Umgebung, die die Seite zeigt. `null`: die Startseite oder kein Fenster der App. */
  environmentOf(page: Pick<Page, 'id'>): OpenEnvironment | null
  /** Die Seite im Fenster mit dem Fokus. `null`: Kein Fenster der App hat ihn. */
  focusedPage(): Page | null
  /** Das Fenster der Seite nach vorn. Ohne offenes Fenster geschieht nichts. */
  focusPage(pageId: number): void
  /** Die Seiten aller offenen Fenster. */
  pages(): Page[]
  /** Die Seiten der offenen Umgebungs-Fenster, mit ihrer Umgebung. */
  environmentPages(): EnvironmentPage[]
  /** `null`, wenn das Fenster mit der Startseite nicht offen ist. */
  startPage(): Page | null
  /**
   * Schließt das Fenster der Seite; es fragt dabei vielleicht nach. Mit
   * `shellsAsked` fragt es nicht noch einmal nach Shells: Ein Wechsel der
   * Umgebung hat das vor dem Öffnen getan (terminal/44, Entscheidung 18).
   */
  closePage(pageId: number, options?: { shellsAsked?: boolean }): void
  /** Fortschritt in Taskleiste und Titel des Fensters, etwa beim Beenden. `undefined` nimmt ihn weg. */
  setProgress(pageId: number, text: string | undefined): void
  /** Zeigt am Fenster und an der App, welche Sessions der Umgebung dich brauchen. */
  showAttention(pageId: number, name: string, sessions: readonly Session[]): void
  /** Meldet offene Inbox-Aktionen nach ihrem kanonischen Umgebungsordner. */
  showInboxAttention?(root: AbsolutePath, ids: readonly string[]): void
}
