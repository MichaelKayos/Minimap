import { CONNECTION_LOST_EXIT_CODE } from '../../shared/terminal'

/**
 * So lange nach dem letzten Mal verbindet ein Terminal nicht wieder von selbst.
 * Stürzt der Helfer jedes Mal kurz nach dem Neuverbinden ab, entstünde sonst ein
 * Kreislauf, in dem alle Terminals immer wieder neu anhängen.
 */
export const RECONNECT_AGAIN_AFTER_MS = 60_000

/**
 * Nach einem Absturz des Prozesses, der die Terminals hält (nur unter
 * Windows), hängt die App jedes verlorene Terminal von selbst neu an, aber
 * höchstens einmal je Minute. Sonst bleibt der Fehler mit „Erneut versuchen“ stehen.
 */
export function reconnects(exitCode: number, lastTriedAt: number | undefined, now: number): boolean {
  if (exitCode !== CONNECTION_LOST_EXIT_CODE) return false
  return lastTriedAt === undefined || now - lastTriedAt >= RECONNECT_AGAIN_AFTER_MS
}
