/**
 * Port „UsageTranscripts“ (kosten/02): der Verbrauch der Sessions einer
 * Umgebung aus den Transkripten von Claude Code, stückweise weitergelesen. Das
 * Kostenbuch (kosten/05) speichert den Stand und gibt ihn beim nächsten Lesen
 * zurück. Ein eigener, schmaler Port statt einer Methode an `ClaudeData`: Das
 * Kostenbuch braucht nur das.
 */
import type { SessionId } from '../../shared/brands'
import type { UsageScope, UsageState } from '../../shared/claude-data/usage-session'

/** Der Konfigurationsordner eines Kontos (mehrere-konten/03) und wie seine Sessions in der App heißen. */
export interface UsageFolder {
  folder: string
  localId(id: SessionId): SessionId
  /** Der Ordner antwortet gerade nicht: nicht hineinsehen, sein alter Stand bleibt. */
  silent?: true
}

export interface UsageTranscripts {
  /**
   * Liest ab `previous` weiter, was in den Projektordnern der Umgebung und ihrer
   * Worktrees dazukam. Wirft nicht: Unlesbare Dateien behalten ihren alten
   * Stand. Aufrufe für dieselbe Umgebung nacheinander, jeder mit dem Ergebnis
   * des vorigen.
   */
  read(scope: UsageScope, previous?: UsageState): Promise<UsageState>
}
