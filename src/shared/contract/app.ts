/** Vertrag für das, was zum Fenster und zur App gehört. */
import type { ClaudeCheckResult } from '../claude-check'
import type { Environment } from '../environment'
import { none, request, type } from './define'

export const app = {
  /**
   * Ist `claude` da und neu genug? Ein Erfolg gilt bis zum Ende der App, nach
   * einem Fehler prüft der nächste Aufruf neu.
   */
  checkClaude: request('app.check-claude', { in: none, out: type<ClaudeCheckResult>() }),
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  environment: request('app.environment', { in: none, out: type<Environment | null>() }),
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage: request('app.show-start-page', { in: none, out: type<void>() })
}
