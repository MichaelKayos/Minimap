/** Vertrag für das, was zum Fenster und zur App gehört. */
import type { ClaudeCheckResult } from '../claude-check'
import type { Environment } from '../environment'
import type { Language } from '../i18n'
import * as v from 'valibot'
import { event, message, none, request, type } from './define'

/** Ein Fehler der Oberfläche für `main.log`: Art, Meldung, Aufrufstelle. Keine Inhalte. */
export const uiErrorReport = v.strictObject({
  operation: v.pipe(v.string(), v.maxLength(200)),
  type: v.pipe(v.string(), v.maxLength(100)),
  message: v.optional(v.pipe(v.string(), v.maxLength(1000))),
  frames: v.pipe(v.array(v.pipe(v.string(), v.maxLength(500))), v.maxLength(8))
})

export type UiErrorReport = v.InferOutput<typeof uiErrorReport>

export const app = {
  /**
   * Ist `claude` da und neu genug? Ein Erfolg gilt bis zum Ende der App, nach
   * einem Fehler prüft der nächste Aufruf neu.
   */
  checkClaude: request('app.check-claude', { in: none, out: type<ClaudeCheckResult>() }),
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  environment: request('app.environment', { in: none, out: type<Environment | null>() }),
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage: request('app.show-start-page', { in: none, out: type<void>() }),
  /** Die Sprache der App jetzt. Das Fenster kennt sie schon beim Laden; nach „Neu laden“ kann die von dort veraltet sein. */
  language: request('app.language', { in: none, out: type<Language>() }),
  /** Die Sprache wurde im Menü umgestellt. Geht an alle Fenster. */
  languageChanged: event('app.language-changed', type<Language>()),
  /**
   * Eine Meldung des Hauptprozesses, die zu diesem Fenster gehört, etwa ein
   * gescheitertes Beenden (U8). Das Fenster zeigt sie als Hinweis.
   */
  notice: event('app.notice', type<WindowNotice>()),
  /** Ein Fehler der Oberfläche, fürs Protokoll des Hauptprozesses (A15). */
  reportError: message('app.report-error', { in: uiErrorReport })
}

export interface WindowNotice {
  message: string
  /** Was das System dazu sagte, eine Zeile darunter. */
  detail?: string
}
