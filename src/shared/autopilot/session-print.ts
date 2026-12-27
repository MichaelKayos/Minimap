/**
 * Seltener neu lesen (always-on-agents/12, Spec Q47): Die Liste der Sessions
 * wird bei jedem Zuwachs eines Transkripts neu gelesen, während Agents laufen
 * etwa alle 250 ms. Der Wächter liest nur bei einer echten Änderung: eine
 * Session kommt dazu, fällt weg oder wechselt ihre ID, ihr Status oder ihr Ort
 * ändert sich. Dazu kommt, was seine Entscheidungen sonst von einer Session
 * lesen (archiviert, automatisch, frühere IDs). Aktivität, Nachrichten, Titel,
 * Modell und Subagents zählen nicht. Rein; ausgeführt von `src/main/autopilot/watcher.ts`.
 */
import type { Session } from '../session'

/** Was von einer Session zählt; ohne Reihenfolge der Liste. */
const printOf = (session: Session): string =>
  JSON.stringify([
    session.id,
    session.kind ?? 'terminal',
    session.providerId ?? null,
    session.status ?? null,
    session.cwd,
    session.worktree ?? null,
    session.worktreeRemoved ?? false,
    session.location ?? null,
    session.archived,
    session.automatic ?? false,
    session.replaces ?? []
  ])

/** Der Fingerabdruck der Sessions; ohne bekannten Status (`undefined`) ein eigener. */
export function sessionPrint(sessions: readonly Session[] | undefined): string {
  if (!sessions) return ''
  return `[${sessions.map(printOf).sort().join(',')}]`
}
