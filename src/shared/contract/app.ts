/** Vertrag für das, was zum Fenster und zur App gehört. */
import {
  runnableCommandIds,
  windowCommandIds,
  type RunnableCommandId,
  type WindowCommandId
} from '../app-menu-commands'
import { draftReference } from '../markdown-draft'
import { providersCheckStatusSchema, type ProvidersCheckStatus } from '../agent-provider'
import type { ClaudeStatus } from '../claude-check'
import type { Environment } from '../environment'
import type { Language, LanguageSetting } from '../i18n'
import * as v from 'valibot'
import { event, message, none, nothing, request, schemaOf } from './define'
import { MAX_STORED_PANES, storedSidebarContent } from './stored-layout'
import { storedTabs } from './stored-tabs'
import { MAX_QUIT_SANDBOXES, quitSandboxAnswerSchema, quitSandboxSchema, type QuitSandbox } from '../sandbox/quitting'
import { PLUGIN_LIFECYCLE } from '../plugins/lifecycle'
import { CLI_NAME } from '../plugins/define'
import { FAILURE_REASONS } from '../plugins/failure'
import { entry, MAX_PATH, requestId } from './values'
import { workspaceChange, workspaceLibraryRead, workspaceWrite } from './workspace-library'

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

/** Die Startzeiten der Oberfläche für die Zeile `start` im Protokoll (performance/03). */
const startReportSchema = v.object({ firstPaint: startTime, usable: startTime })

export type StartReport = v.InferOutput<typeof startReportSchema>

/** Die Antworten auf die Rückfrage beim Beenden, in der Reihenfolge der Knöpfe. */
const QUIT_CHOICES = ['keep', 'stop', 'cancel'] as const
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
  /** Sandbox-Projekte, über die der Nutzer entscheidet oder die bleiben (sandbox-projekt/09); nur beim Beenden. */
  sandboxes?: QuitSandbox[]
}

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
const languageSetting = schemaOf<LanguageSetting>()(v.picklist(['system', 'de', 'en']))

const environment = schemaOf<Environment>()(
  v.object({ name: v.string(), path: v.string(), sandbox: v.exactOptional(v.literal(true)) })
)

const quitQuestion = schemaOf<QuitQuestion>()(
  v.object({
    requestId: v.number(),
    message: v.string(),
    detail: v.exactOptional(v.string()),
    keep: v.string(),
    stop: v.exactOptional(v.string()),
    cancel: v.string(),
    focusCancel: v.exactOptional(v.boolean()),
    sandboxes: v.exactOptional(v.array(quitSandboxSchema))
  })
)

const layoutWriteOutcome = v.picklist(['stored', 'superseded', 'failed'])
export type LayoutWriteOutcome = v.InferOutput<typeof layoutWriteOutcome>

const pluginLifecycle = v.array(
  v.object({ id: v.pipe(v.string(), v.maxLength(200)), lifecycle: v.picklist(PLUGIN_LIFECYCLE) })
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
  claudeStatusChanged: event('app.claude-status-changed', claudeStatus, { role: 'state' }),
  /** Status aller registrierten KI-Anbieter (claude, gemini, …). */
  providersStatus: request('app.providers-status', {
    in: none,
    out: schemaOf<ProvidersCheckStatus>()(providersCheckStatusSchema),
    reads: true
  }),
  /** Prüft alle registrierten KI-Anbieter erneut. */
  recheckProviders: request('app.recheck-providers', {
    in: none,
    out: schemaOf<ProvidersCheckStatus>()(providersCheckStatusSchema)
  }),
  /** Der Status der KI-Anbieter hat sich geändert. Geht an alle Fenster. */
  providersStatusChanged: event(
    'app.providers-status-changed',
    schemaOf<ProvidersCheckStatus>()(providersCheckStatusSchema),
    { role: 'state' }
  ),
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  environment: request('app.environment', { in: none, out: v.nullable(environment), reads: true }),
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage: request('app.show-start-page', { in: none, out: nothing, reads: true }),
  /** Ob ein Symbol im Statusbereich steht (ADR 0025); ohne gilt „Knopf Schließen: In den Tray“ nicht (app-rahmen/81). */
  trayAvailable: request('app.tray-available', { in: none, out: v.boolean(), reads: true }),
  /** Das Symbol kam später (Linux: Antwort über DBus, app-rahmen/81). Geht an alle Fenster. */
  trayAvailableChanged: event('app.tray-available-changed', v.boolean(), { role: 'state' }),
  /** Die Sprache der App jetzt. Das Fenster kennt sie schon beim Laden; nach „Neu laden“ kann die von dort veraltet sein. */
  language: request('app.language', { in: none, out: language, reads: true }),
  /** Die Sprache wurde im Menü umgestellt. Geht an alle Fenster. */
  languageChanged: event('app.language-changed', language, { role: 'state' }),
  /**
   * Die Wahl der Sprache von der Seite Einstellungen (app-rahmen/75): wie die Wahl im Menü
   * über `setLanguageSetting`, damit Menü und alle Fenster folgen.
   */
  setLanguage: message('app.set-language', { in: languageSetting }),
  /**
   * Die gemerkten Tabs der Umgebung dieses Fensters (app-rahmen/95, früher die eine Anordnung, app-rahmen/43),
   * dazu die Dateien darin, die sich nicht wiederherstellen lassen; `legacy`: Es war ein alter Eintrag. `null` ohne
   * Eintrag, `unavailable` bei ungültigem, unbekanntem oder nicht lesbarem.
   */
  layout: request('app.layout', {
    in: none,
    out: v.union([
      v.null(),
      v.literal('unavailable'),
      v.object({
        tabs: storedTabs,
        legacy: v.exactOptional(v.literal(true)),
        missing: v.pipe(v.array(v.pipe(v.string(), v.maxLength(MAX_PATH))), v.maxLength(MAX_STORED_PANES)),
        incomplete: v.exactOptional(v.literal(true))
      })
    ]),
    reads: true
  }),
  /**
   * Welche dieser Pfade es in der Umgebung dieses Fensters nicht mehr als Datei
   * gibt, etwa bevor Zurück und Vor eine Anordnung wiederherstellen (app-rahmen/44).
   * Ohne Umgebung alle.
   */
  missingFiles: request('app.missing-files', {
    in: v.pipe(v.array(entry), v.maxLength(MAX_STORED_PANES)),
    out: v.pipe(v.array(v.pipe(v.string(), v.maxLength(MAX_PATH))), v.maxLength(MAX_STORED_PANES)),
    reads: true
  }),
  /**
   * Die Tabs der Umgebung dieses Fensters haben sich geändert; `null`: Es
   * gibt nichts mehr zu merken. Der Hauptprozess schreibt gedrosselt und beim Schließen
   * des Fensters (`main/windows/layout-store.ts`). Erst danach gilt sie als bestätigt.
   */
  setLayout: request('app.set-layout', {
    in: v.union([v.nullable(storedTabs), v.object({ layout: v.nullable(storedTabs), ifStored: storedTabs })]),
    out: layoutWriteOutcome
  }),
  /**
   * Was der Nutzer zuletzt in die rechte Seitenleiste der Umgebung dieses Fensters
   * gelegt hat (native-agent-sessions/53, D50); `null` ohne gemerkte oder lesbare Wahl.
   */
  rightSidebar: request('app.right-sidebar', { in: none, out: v.nullable(storedSidebarContent), reads: true }),
  /** Merkt die Wahl der rechten Seitenleiste für die Umgebung dieses Fensters; `null` vergisst sie. */
  setRightSidebar: message('app.set-right-sidebar', { in: v.nullable(storedSidebarContent) }),
  /** Lokale Vorlagen sowie gespeicherte Ansichten und der Vorlagenentwurf für die Umgebung des Fensters. */
  workspaceLibrary: request('app.workspace-library', { in: none, out: workspaceLibraryRead, reads: true }),
  /** Bestätigt die Änderung erst nach dem atomaren Schreiben der betroffenen Einträge. */
  changeWorkspace: request('app.change-workspace', { in: workspaceChange, out: workspaceWrite }),
  /**
   * Ein Befehl des App-Menüs, den das Register ans Fenster schickt (`window: true` in
   * `app-menu-commands.ts`), gewählt im Menü oder über sein Kürzel. Das Fenster führt ihn
   * über seine Tabelle von Handlern aus (`followCommands`, app-rahmen/49).
   */
  commandRequested: event('app.command-requested', schemaOf<WindowCommandId>()(v.picklist(windowCommandIds)), {
    role: 'command'
  }),
  /**
   * Ein Befehl einer Nutzer-Erweiterung, gewählt im App-Menü (erweiterungen/28): `<id>.<befehl>`. Das Fenster, in dem
   * gewählt wurde, findet den Besitzer und führt ihn über das Bündel aus; beim ersten Mal lädt es.
   */
  userCommandRequested: event(
    'app.user-command-requested',
    v.pipe(v.string(), v.maxLength(140), v.regex(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)),
    { role: 'command' }
  ),
  /**
   * Führt einen Befehl des App-Menüs aus, gewählt in der Suche (suche/02): derselbe Weg
   * wie Menü und Kürzel. Der Hauptprozess prüft, ob er für dieses Fenster gerade
   * wählbar ist; ein Befehl mit `window: true` kommt als `commandRequested` zurück.
   */
  runCommand: message('app.run-command', {
    in: schemaOf<RunnableCommandId>()(v.picklist(runnableCommandIds))
  }),
  /** Läuft eine Aufzeichnung? Die Suche bietet danach „starten“ oder „beenden“ an (suche/02). */
  recording: request('app.recording', { in: none, out: v.boolean(), reads: true }),
  /**
   * Eine Meldung des Hauptprozesses, die zu diesem Fenster gehört, etwa ein
   * gescheitertes Beenden (U8). Das Fenster zeigt sie als Hinweis.
   */
  notice: event(
    'app.notice',
    schemaOf<WindowNotice>()(
      v.object({ message: v.string(), detail: v.exactOptional(v.string()), calm: v.exactOptional(v.literal(true)) })
    ),
    { role: 'command' }
  ),
  /** Ein Fehler der Oberfläche, fürs Protokoll des Hauptprozesses (A15). */
  reportError: message('app.report-error', { in: uiErrorReportSchema }),
  /**
   * Das erste Bild und die bedienbare Oberfläche, einmal je Seitenladen. Der
   * Hauptprozess schreibt daraus die Zeile `start` (performance/03). Eine Nachricht:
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
  leaveRequested: event('app.leave-requested', v.number(), { role: 'command' }),
  /**
   * Kommt vor `leaveRequested` mit derselben Nummer, wenn das Fenster danach neu lädt (erweiterungen/96, 97): Dann
   * fragt es auch nach Zeichnungen auf Seiten, die das Schließen ohne Frage gehen lässt.
   */
  leaveForReload: event('app.leave-for-reload', v.number(), { role: 'command' }),
  /** Das Studio wartet auf die Entscheidung. Keine parallele native Rückfrage. */
  checkingLeave: message('app.checking-leave', { in: v.object({ requestId }) }),
  /** Bei neuer Eingabe darf das Fenster seine vorherige Zustimmung widerrufen. */
  answerLeave: message('app.answer-leave', {
    in: v.object({
      requestId,
      allowed: v.boolean(),
      drafts: v.exactOptional(v.pipe(v.array(draftReference), v.maxLength(MAX_STORED_PANES)))
    })
  }),
  /**
   * Der Kern aus `minimap serve` will wissen, ob das Fenster Ungespeichertes hat, bevor er endet (E263,
   * agenten-zugriff/33). Anders als bei `leaveRequested` sieht der Nutzer nichts: Das Fenster fragt nicht, speichert
   * nicht und antwortet gleich mit `answerUnsaved`. Ohne Antwort gilt es als möglich.
   */
  unsavedQuestion: event('app.unsaved-question', v.number(), { role: 'command' }),
  answerUnsaved: message('app.answer-unsaved', { in: v.object({ requestId, unsaved: v.boolean() }) }),
  /** Der Dienst prüft laufende Arbeit und schreibt die Wahl für eine einzelne Erweiterung. */
  switchPlugin: request('app.switch-plugin', {
    in: v.object({
      id: v.pipe(v.string(), v.maxLength(200), v.regex(CLI_NAME)),
      action: v.picklist(['enable', 'disable', 'retry'])
    }),
    out: v.boolean()
  }),
  /** Verfügbare Kern-Hauptteile im Profil. Lesen startet keine Erweiterung. */
  pluginLifecycle: request('app.plugin-lifecycle', { in: none, out: pluginLifecycle, reads: true }),
  pluginLifecycleChanged: event('app.plugin-lifecycle-changed', pluginLifecycle, { role: 'state' }),
  /**
   * Die Kern-Erweiterungen, deren Start im Hauptprozess fehlschlug, mit Grund (erweiterungen/07, `switchMainPlugins`):
   * Die Liste zeigt sie als „fehlgeschlagen“; wer sie nutzt, als „braucht X“. Aus und wieder ein versucht es neu.
   */
  pluginFailures: request('app.plugin-failures', {
    in: none,
    out: v.array(v.object({ id: v.pipe(v.string(), v.maxLength(200)), reason: v.picklist(FAILURE_REASONS) })),
    reads: true
  }),
  /** Das Fenster soll die Felder der Erweiterung `plugin` abschließen; Antwort mit `answerPluginLeaving`. */
  pluginLeaving: event('app.plugin-leaving', v.object({ requestId: v.number(), plugin: v.string() }), {
    role: 'command'
  }),
  /** `allowed`: Die Felder sind gespeichert oder verworfen; `false`: abgebrochen, die Erweiterung bleibt an. */
  answerPluginLeaving: message('app.answer-plugin-leaving', { in: v.object({ requestId, allowed: v.boolean() }) }),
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
  quitQuestion: event('app.quit-question', quitQuestion, { role: 'command' }),
  /** Die Rückfrage steht im Fenster: Das System fragt nicht mehr daneben, wie lange der Nutzer auch liest. */
  quitQuestionShown: message('app.quit-question-shown', { in: v.object({ requestId }) }),
  /** Die Antwort auf `quitQuestion`, mit der Wahl zu ihren Sandbox-Projekten. */
  answerQuit: message('app.answer-quit', {
    in: v.object({
      requestId,
      choice: v.picklist(QUIT_CHOICES),
      sandboxes: v.exactOptional(v.pipe(v.array(quitSandboxAnswerSchema), v.maxLength(MAX_QUIT_SANDBOXES)))
    })
  })
}

export interface WindowNotice {
  message: string
  /** Was das System dazu sagte, eine Zeile darunter. */
  detail?: string
  /** Ein ruhiger Hinweis, kein Fehler (ADR 0025: erstes Verbergen): `role="status"` statt `alert`. */
  calm?: true
}
