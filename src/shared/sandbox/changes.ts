/**
 * Was an einer Sandbox seit ihrem ersten Commit anders ist (ADR 0048, Entscheidung 9). Die Teile stehen einzeln, weil
 * Rückfragen Änderungen und Worktrees getrennt nennen; Sessions zählen nicht.
 */
interface SandboxChanges {
  /** Commits nach dem ersten, auf jedem Branch, Tag oder losgelösten HEAD; eine umgeschriebene Geschichte zählt mit. */
  commits: number
  stashes: number
  /**
   * Nicht committete Dateien samt neuen. Was die `.gitignore` der Sandbox ausnimmt, zählt nicht; eine neue
   * `.gitignore`, die sich selbst ausblendet, zählt.
   */
  files: number
  /** Texte des Nutzers, die nur Minimap hält: ungespeicherte aus dem Editor, Entwürfe von Nachrichten und Notizen. */
  drafts: number
  /** Angemeldete Worktrees und was sonst noch im Ordner für Worktrees neben der Sandbox liegt. */
  worktrees: number
  /** Alles zusammen; nur `0` heißt „Unverändert“. */
  total: number
}

/** `unknown`: Der Stand ließ sich nicht lesen. Das ist nie „Unverändert“. */
export type SandboxChangesReply = SandboxChanges | { reason: 'unknown' }
