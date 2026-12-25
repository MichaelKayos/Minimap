/**
 * Ist Claude Code geprüft und bereit (app-rahmen/32)? Bis dahin sind alle
 * Einstiege in eine neue Session aus, auch die im Menü der App und im
 * Rechtsklick-Menü des Explorers. Den Stand setzt die Prüfung im Hintergrund
 * (`claude-status.ts`); `app/compose.ts` legt ihn an und reicht ihn weiter.
 */
export function createClaudeReady() {
  let ready = false
  let checking = true
  const listeners = new Set<() => void>()

  return {
    ready: (): boolean => ready,

    /** Ob die Prüfung noch läuft: Bis zu ihrem Ende sagt „nicht bereit“ nichts (workflows/74). */
    checking: (): boolean => checking && !ready,

    set(next: boolean, open = false): void {
      checking = open
      if (next === ready) return
      ready = next
      for (const listener of [...listeners]) listener()
    },

    onChanged(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

/** Der Stand, wie `createClaudeReady` ihn anlegt. */
export type ClaudeReady = ReturnType<typeof createClaudeReady>
