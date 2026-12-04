import { CONNECTION_LOST_EXIT_CODE } from '../../shared/terminal'

/**
 * Nach einem Absturz des Prozesses, der die Terminals hält (nur unter
 * Windows), hängt die App jedes verlorene Terminal einmal von selbst neu an.
 * Scheitert das, bleibt der Fehler mit „Erneut versuchen“ stehen.
 */
export function reconnects(exitCode: number, alreadyTried: boolean): boolean {
  return exitCode === CONNECTION_LOST_EXIT_CODE && !alreadyTried
}
