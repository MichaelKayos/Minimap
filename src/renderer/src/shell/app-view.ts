/**
 * Was das Fenster zeigt (`App.vue`): erst Laden, dann die Umgebung oder die
 * Startseite. Auf Claude Code wartet keine Ansicht: Es wird im Hintergrund
 * geprüft (app-rahmen/32, `stores/startup.ts`).
 */
import type { Environment } from '../../../shared/environment'

type AppView = 'loading' | 'environment' | 'start'

/** `environment`: `null` heißt, dieses Fenster zeigt die Startseite; `undefined`, dass es noch nicht bekannt ist. */
export function appView(environment: Environment | null | undefined): AppView {
  if (environment === undefined) return 'loading'
  return environment ? 'environment' : 'start'
}
