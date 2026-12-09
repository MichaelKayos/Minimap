/** Vertrag für das, was zum Fenster und zur App gehört. */
import type { ClaudeStatus } from '../claude-check'
import type { Environment } from '../environment'
import type { Language } from '../i18n'
import * as v from 'valibot'
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from '../sidebar-width'
import { event, message, none, request, type } from './define'
import { requestId } from './values'

/** Ein Fehler der Oberfläche für `main.log`: Art, Meldung, Aufrufstelle. Keine Inhalte. */
const uiErrorReportSchema = v.strictObject({
  operation: v.pipe(v.string(), v.maxLength(200)),
  type: v.pipe(v.string(), v.maxLength(100)),
  message: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  frames: v.pipe(v.array(v.pipe(v.string(), v.maxLength(500))), v.maxLength(8))
})

export type UiErrorReport = v.InferOutput<typeof uiErrorReportSchema>

/** Die Antworten auf die Rückfrage beim Beenden, in der Reihenfolge der Knöpfe. */
export const QUIT_CHOICES = ['keep', 'stop', 'cancel'] as const
export type QuitChoice = (typeof QUIT_CHOICES)[number]

/** Die Rückfrage beim Beenden, mit den Texten aus dem Hauptprozess. */
export interface QuitQuestion {
  requestId: number
  message: string
  detail: string
  keep: string
  stop: string
  cancel: string
}

/** Die Reiter der Seitenleiste (session-baum-seitenleiste/42): Explorer oder Sessions. */
export const SIDEBAR_TABS = ['explorer', 'sessions'] as const
export type SidebarTab = (typeof SIDEBAR_TABS)[number]

/** Eine Stelle in der Seite, in CSS-Pixeln, ganzzahlig, wie sie ein Knopf liefert. */
const pagePoint = v.strictObject({
  x: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000)),
  y: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000))
})

export const app = {
  /**
   * Ist `claude` da und neu genug? Der Hauptprozess prüft im Hintergrund ab dem
   * Start (app-rahmen/32); das hier ist der Stand jetzt, auch `checking`.
   */
  claudeStatus: request('app.claude-status', { in: none, out: type<ClaudeStatus>() }),
  /** „Erneut prüfen“: prüft nach einem Fehler neu. Ein Erfolg gilt bis zum Ende der App. */
  recheckClaude: request('app.recheck-claude', { in: none, out: type<ClaudeStatus>() }),
  /** Der Stand der Prüfung hat sich geändert. Geht an alle Fenster. */
  claudeStatusChanged: event('app.claude-status-changed', type<ClaudeStatus>()),
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  environment: request('app.environment', { in: none, out: type<Environment | null>() }),
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage: request('app.show-start-page', { in: none, out: type<void>() }),
  /** Die Sprache der App jetzt. Das Fenster kennt sie schon beim Laden; nach „Neu laden“ kann die von dort veraltet sein. */
  language: request('app.language', { in: none, out: type<Language>() }),
  /** Die Sprache wurde im Menü umgestellt. Geht an alle Fenster. */
  languageChanged: event('app.language-changed', type<Language>()),
  /** Die gemerkte Breite der Seitenleiste in Pixeln; `null`, solange der Nutzer keine gewählt hat. */
  sidebarWidth: request('app.sidebar-width', { in: none, out: type<number | null>() }),
  /** Der Nutzer hat die Seitenleiste breiter oder schmaler gezogen. */
  setSidebarWidth: message('app.set-sidebar-width', {
    in: v.pipe(v.number(), v.integer(), v.minValue(SIDEBAR_MIN_WIDTH), v.maxValue(SIDEBAR_MAX_WIDTH))
  }),
  /** Die Breite der Seitenleiste hat sich geändert, auch in einem anderen Fenster. Geht an alle Fenster. */
  sidebarWidthChanged: event('app.sidebar-width-changed', type<number>()),
  /** Ist die Seitenleiste eingeklappt (app-rahmen/31)? `false`, solange der Nutzer sie nie eingeklappt hat. */
  sidebarCollapsed: request('app.sidebar-collapsed', { in: none, out: type<boolean>() }),
  /** Der Nutzer hat die Seitenleiste im breiten Fenster ein- oder ausgeklappt. */
  setSidebarCollapsed: message('app.set-sidebar-collapsed', { in: v.boolean() }),
  /** Die Seitenleiste wurde ein- oder ausgeklappt, auch in einem anderen Fenster. Geht an alle Fenster. */
  sidebarCollapsedChanged: event('app.sidebar-collapsed-changed', type<boolean>()),
  /** Der zuletzt gewählte Reiter je Ordner der Umgebung; leer, solange der Nutzer keinen gewählt hat. */
  sidebarTabs: request('app.sidebar-tabs', { in: none, out: type<Record<string, SidebarTab>>() }),
  /** Der Nutzer hat in diesem Ordner einen Reiter der Seitenleiste gewählt. */
  setSidebarTab: message('app.set-sidebar-tab', {
    in: v.strictObject({ folder: v.pipe(v.string(), v.minLength(1), v.maxLength(1000)), tab: v.picklist(SIDEBAR_TABS) })
  }),
  /** „Ansicht → Seitenleiste“ wurde gewählt: Das Fenster vorn tut, was sein Knopf in der Titelzeile tut. */
  sidebarToggleRequested: event('app.sidebar-toggle-requested', type<void>()),
  /**
   * Eine Meldung des Hauptprozesses, die zu diesem Fenster gehört, etwa ein
   * gescheitertes Beenden (U8). Das Fenster zeigt sie als Hinweis.
   */
  notice: event('app.notice', type<WindowNotice>()),
  /** Ein Fehler der Oberfläche, fürs Protokoll des Hauptprozesses (A15). */
  reportError: message('app.report-error', { in: uiErrorReportSchema }),
  /** Die Antwort auf `leaveRequested`: Darf das Fenster schließen? */
  answerLeave: message('app.answer-leave', { in: v.object({ requestId, allowed: v.boolean() }) }),
  /**
   * Öffnet einen Link im Browser. Der Hauptprozess prüft ihn (nur http und
   * https, ohne Zugangsdaten) und begrenzt die Links je Fenster (A2).
   */
  openExternal: message('app.open-external', { in: v.strictObject({ url: v.pipe(v.string(), v.maxLength(2000)) }) }),
  /**
   * Öffnet das App-Menü als natives Popup an dieser Stelle der Seite: ☰ in der
   * Titelzeile oder Alt allein (app-rahmen/28). Unter macOS ohne Wirkung, dort
   * steht das Menü in der Menüleiste des Systems.
   */
  showMenu: message('app.show-menu', { in: pagePoint }),
  /** Holt das Fenster nach vorn, etwa weil es eine Rückfrage zeigt. */
  focusWindow: message('app.focus-window', { in: none }),
  /**
   * Die App soll enden, während Sessions laufen: Das Fenster fragt, was mit
   * ihnen geschieht (app-rahmen/27). Antwort mit `app.answerQuit`.
   */
  quitQuestion: event('app.quit-question', type<QuitQuestion>()),
  /** Die Antwort auf `quitQuestion`. */
  answerQuit: message('app.answer-quit', { in: v.object({ requestId, choice: v.picklist(QUIT_CHOICES) }) })
}

// Nicht unter `app`: Das Preload-Skript antwortet selbst, solange die
// Oberfläche nicht angemeldet ist. Sie hat dann nichts zu verlieren.

/**
 * Der Hauptprozess will das Fenster schließen oder die App beenden und fragt,
 * ob das geht. Der Wert ist die ID der Frage; die Antwort kommt mit
 * `app.answerLeave`.
 */
export const leaveRequested = event('app.leave-requested', type<number>())

export interface WindowNotice {
  message: string
  /** Was das System dazu sagte, eine Zeile darunter. */
  detail?: string
}
