/**
 * Was das Fenster zeigt (`App.vue`): erst Laden, dann entweder der Hinweis,
 * dass claude fehlt, die Umgebung oder die Startseite.
 */
import type { ClaudeCheckResult } from '../../shared/claude-check'
import type { Environment } from '../../shared/environment'

export type AppView = 'loading' | 'startup-hint' | 'environment' | 'start'

/**
 * `environment`: `null` heißt, dieses Fenster zeigt die Startseite; `undefined`,
 * dass noch nicht bekannt ist, welche Umgebung. Solange die Prüfung nicht
 * geklappt hat, ist von der App nichts zu sehen.
 */
export function appView(result: ClaudeCheckResult | undefined, environment: Environment | null | undefined): AppView {
  if (!result || environment === undefined) return 'loading'
  if (!result.ok) return 'startup-hint'
  return environment ? 'environment' : 'start'
}

/** Beim Laden sagt der Text, worauf gewartet wird: erst auf die Umgebung, dann auf die Prüfung. */
export const loadingLabel = (environment: Environment | null | undefined): 'opening' | 'checking' =>
  environment === undefined ? 'opening' : 'checking'
