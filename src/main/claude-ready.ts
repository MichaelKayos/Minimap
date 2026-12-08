/**
 * Ist Claude Code geprüft und bereit (app-rahmen/32)? Bis dahin sind alle
 * Einstiege in eine neue Session aus, auch die im Menü der App und im
 * Rechtsklick-Menü des Explorers. Den Stand setzt die Prüfung im Hintergrund
 * (`claude-status.ts`, verdrahtet in `app/compose.ts`).
 */
let ready = false
const listeners = new Set<() => void>()

export const claudeReady = (): boolean => ready

export function setClaudeReady(next: boolean): void {
  if (next === ready) return
  ready = next
  for (const listener of [...listeners]) listener()
}

export function onClaudeReadyChanged(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
