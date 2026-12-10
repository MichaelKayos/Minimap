/** Vertrag für das, was zum Fenster und zur App gehört. */
import type { ClaudeStatus } from '../claude-check'
import type { Environment } from '../environment'
import type { Language } from '../i18n'
import * as v from 'valibot'
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from '../sidebar-width'
import { event, message, none, nothing, request, schemaOf } from './define'
import { MAX_STORED_PANES, storedLayout } from './stored-layout'
import { MAX_PATH, requestId } from './values'

/** Ein Fehler der Oberfläche für `main.log`: Art, Meldung, Aufrufstelle. Keine Inhalte. */
const uiErrorReportSchema = v.object({
  operation: v.pipe(v.string(), v.maxLength(200)),
  type: v.pipe(v.string(), v.maxLength(100)),
  message: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  frames: v.pipe(v.array(v.pipe(v.string(), v.maxLength(500))), v.maxLength(8))
})

export type UiErrorReport = v.InferOutput<typeof uiErrorReportSchema>

/** Zeitpunkte in Millisekunden seit 1970; der Hauptprozess rechnet sie auf seine Zeitachse um. */
const startTime = v.pipe(v.number(), v.minValue(0), v.maxValue(8.64e15))

/** Die Startzeiten der Oberfläche für die Zeile `start` im Protokoll (technik/151). */
const startReportSchema = v.object({ firstPaint: startTime, usable: startTime })

export type StartReport = v.InferOutput<typeof startReportSchema>

/** Die Antworten auf die Rückfrage beim Beenden, in der Reihenfolge der Knöpfe. */
export const QUIT_CHOICES = ['keep', 'stop', 'cancel'] as const
export type QuitChoice = (typeof QUIT_CHOICES)[number]

/** Die Rückfrage beim Beenden, mit den Texten aus dem Hauptprozess. */
export interface QuitQuestion {
  requestId: number
  message: string
  /** Fehlt, wenn keine Session läuft: Dann nennt der Titel nur Terminals (terminal/44). */
  detail?: string
  keep: string
  /** Fehlt ohne laufende Session; dann gibt es nur `keep` (beenden bzw. schließen) und `cancel`. */
  stop?: string
  cancel: string
  /** Der Fokus liegt auf „Abbrechen“: Die Antwort schließt Terminals, in denen ein Programm läuft (terminal/44). */
  focusCancel?: boolean
}

/** Die Reiter der Seitenleiste (session-baum-seitenleiste/42): Explorer oder Sessions. */
export const SIDEBAR_TABS = ['explorer', 'sessions'] as const
export type SidebarTab = (typeof SIDEBAR_TABS)[number]

/** Eine Stelle in der Seite, in CSS-Pixeln, ganzzahlig, wie sie ein Knopf liefert. */
const pagePoint = v.object({
  x: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000)),
  y: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000))
})

/** Die Felder von `ClaudeProblem`, für den Fall `failed`. */
const claudeProblem = {
  missing: v.string(),
  fix: v.object({ kind: v.picklist(['install', 'update']), command: v.string() }),
  details: v.string()
}

const claudeStatus = schemaOf<ClaudeStatus>()(
  v.variant('state', [
    v.object({ state: v.literal('checking') }),
    v.object({ state: v.literal('ok') }),
    v.object({ state: v.literal('failed'), ...claudeProblem })
  ])
)

// Nur der Typ aus `../i18n`: Der Wert zöge die Kataloge in den Preload.
const language = schemaOf<Language>()(v.picklist(['de', 'en']))

const environment = schemaOf<Environment>()(v.object({ name: v.string(), path: v.string() }))

const quitQuestion = schemaOf<QuitQuestion>()(
  v.object({
    requestId: v.number(),
    message: v.string(),
    detail: v.exactOptional(v.string()),
    keep: v.string(),
    stop: v.exactOptional(v.string()),
    cancel: v.string(),
    focusCancel: v.exactOptional(v.boolean())
  })
)

export const app = {
  /**
   * Ist `claude` da und neu genug? Der Hauptprozess prüft im Hintergrund ab dem
   * Start (app-rahmen/32); das hier ist der Stand jetzt, auch `checking`.
   */
  claudeStatus: request('app.claude-status', { in: none, out: claudeStatus, reads: true }),
  /** „Erneut prüfen“: prüft nach einem Fehler neu. Ein Erfolg gilt bis zum Ende der App. */
  recheckClaude: request('app.recheck-claude', { in: none, out: claudeStatus }),
  /** Der Stand der Prüfung hat sich geändert. Geht an alle Fenster. */
  claudeStatusChanged: event('app.claude-status-changed', claudeStatus),
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  environment: request('app.environment', { in: none, out: v.nullable(environment), reads: true }),
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage: request('app.show-start-page', { in: none, out: nothing, reads: true }),
  /** Die Sprache der App jetzt. Das Fenster kennt sie schon beim Laden; nach „Neu laden“ kann die von dort veraltet sein. */
  language: request('app.language', { in: none, out: language, reads: true }),
  /** Die Sprache wurde im Menü umgestellt. Geht an alle Fenster. */
  languageChanged: event('app.language-changed', language),
  /** Die gemerkte Breite der Seitenleiste in Pixeln; `null`, solange der Nutzer keine gewählt hat. */
  sidebarWidth: request('app.sidebar-width', { in: none, out: v.nullable(v.number()), reads: true }),
  /** Der Nutzer hat die Seitenleiste breiter oder schmaler gezogen. */
  setSidebarWidth: message('app.set-sidebar-width', {
    in: v.pipe(v.number(), v.integer(), v.minValue(SIDEBAR_MIN_WIDTH), v.maxValue(SIDEBAR_MAX_WIDTH))
  }),
  /** Die Breite der Seitenleiste hat sich geändert, auch in einem anderen Fenster. Geht an alle Fenster. */
  sidebarWidthChanged: event('app.sidebar-width-changed', v.number()),
  /** Ist die Seitenleiste eingeklappt (app-rahmen/31)? `false`, solange der Nutzer sie nie eingeklappt hat. */
  sidebarCollapsed: request('app.sidebar-collapsed', { in: none, out: v.boolean(), reads: true }),
  /** Der Nutzer hat die Seitenleiste im breiten Fenster ein- oder ausgeklappt. */
  setSidebarCollapsed: message('app.set-sidebar-collapsed', { in: v.boolean() }),
  /** Die Seitenleiste wurde ein- oder ausgeklappt, auch in einem anderen Fenster. Geht an alle Fenster. */
  sidebarCollapsedChanged: event('app.sidebar-collapsed-changed', v.boolean()),
  /** Der zuletzt gewählte Reiter je Ordner der Umgebung; leer, solange der Nutzer keinen gewählt hat. */
  sidebarTabs: request('app.sidebar-tabs', {
    in: none,
    out: v.record(v.string(), v.picklist(SIDEBAR_TABS)),
    reads: true
  }),
  /** Der Nutzer hat in diesem Ordner einen Reiter der Seitenleiste gewählt. */
  setSidebarTab: message('app.set-sidebar-tab', {
    in: v.object({ folder: v.pipe(v.string(), v.minLength(1), v.maxLength(1000)), tab: v.picklist(SIDEBAR_TABS) })
  }),
  /**
   * Die gemerkte Anordnung der Umgebung dieses Fensters (app-rahmen/43), dazu
   * die Dateien darin, die es nicht mehr gibt. `null` ohne gemerkte Anordnung,
   * im Fenster der Startseite und bei einer kaputten oder neueren Datei.
   */
  layout: request('app.layout', {
    in: none,
    out: v.nullable(
      v.object({
        layout: storedLayout,
        missing: v.pipe(v.array(v.pipe(v.string(), v.maxLength(MAX_PATH))), v.maxLength(MAX_STORED_PANES))
      })
    ),
    reads: true
  }),
  /**
   * Welche dieser Pfade es in der Umgebung dieses Fensters nicht mehr als Datei
   * gibt, etwa bevor Zurück und Vor eine Anordnung wiederherstellen (app-rahmen/44).
   * Ohne Umgebung alle.
   */
  missingFiles: request('app.missing-files', {
    in: v.pipe(v.array(v.pipe(v.string(), v.maxLength(MAX_PATH))), v.maxLength(MAX_STORED_PANES)),
    out: v.pipe(v.array(v.pipe(v.string(), v.maxLength(MAX_PATH))), v.maxLength(MAX_STORED_PANES)),
    reads: true
  }),
  /**
   * Die Anordnung der Umgebung dieses Fensters hat sich geändert; `null`: Es
   * gibt keine mehr. Der Hauptprozess schreibt gedrosselt und beim Schließen
   * des Fensters (`main/windows/layout-store.ts`).
   */
  setLayout: message('app.set-layout', { in: v.nullable(storedLayout) }),
  /** „Ansicht → Seitenleiste“ wurde gewählt: Das Fenster vorn tut, was sein Knopf in der Titelzeile tut. */
  sidebarToggleRequested: event('app.sidebar-toggle-requested', nothing),
  /**
   * Eine Meldung des Hauptprozesses, die zu diesem Fenster gehört, etwa ein
   * gescheitertes Beenden (U8). Das Fenster zeigt sie als Hinweis.
   */
  notice: event(
    'app.notice',
    schemaOf<WindowNotice>()(v.object({ message: v.string(), detail: v.exactOptional(v.string()) }))
  ),
  /** Ein Fehler der Oberfläche, fürs Protokoll des Hauptprozesses (A15). */
  reportError: message('app.report-error', { in: uiErrorReportSchema }),
  /**
   * Das erste Bild und die bedienbare Oberfläche, einmal je Seitenladen. Der
   * Hauptprozess schreibt daraus die Zeile `start` (technik/151). Eine Nachricht:
   * Ginge sie verloren, fehlte nur die Zeile.
   */
  reportStart: message('app.report-start', { in: startReportSchema }),
  /**
   * Der Hauptprozess will das Fenster schließen oder die App beenden und fragt,
   * ob das geht. Der Wert ist die ID der Frage; die Antwort kommt mit
   * `answerLeave`. Der Client lässt nur die letzte Anmeldung gelten und
   * antwortet selbst mit Ja, solange keine da ist: Eine Oberfläche, die noch
   * nicht angemeldet ist, hat nichts zu verlieren.
   */
  leaveRequested: event('app.leave-requested', v.number()),
  /** Die Antwort auf `leaveRequested`: Darf das Fenster schließen? */
  answerLeave: message('app.answer-leave', { in: v.object({ requestId, allowed: v.boolean() }) }),
  /**
   * Öffnet einen Link im Browser. Der Hauptprozess prüft ihn (nur http und
   * https, ohne Zugangsdaten) und begrenzt die Links je Fenster (A2).
   */
  openExternal: message('app.open-external', {
    in: v.object({ url: v.pipe(v.string(), v.maxLength(2000)) }),
    reads: true
  }),
  /**
   * Öffnet das App-Menü als natives Popup an dieser Stelle der Seite: ☰ in der
   * Titelzeile oder Alt allein (app-rahmen/28). Unter macOS ohne Wirkung, dort
   * steht das Menü in der Menüleiste des Systems.
   */
  showMenu: message('app.show-menu', { in: pagePoint, reads: true }),
  /** Holt das Fenster nach vorn, etwa weil es eine Rückfrage zeigt. */
  focusWindow: message('app.focus-window', { in: none, reads: true }),
  /**
   * Die App soll enden, während Sessions laufen: Das Fenster fragt, was mit
   * ihnen geschieht (app-rahmen/27). Antwort mit `app.answerQuit`.
   */
  quitQuestion: event('app.quit-question', quitQuestion),
  /** Die Antwort auf `quitQuestion`. */
  answerQuit: message('app.answer-quit', { in: v.object({ requestId, choice: v.picklist(QUIT_CHOICES) }) })
}

export interface WindowNotice {
  message: string
  /** Was das System dazu sagte, eine Zeile darunter. */
  detail?: string
}
