// Typen für tests/unit/scripts/plugin-removal.test.ts.
export type Tolerated = { file: string; followUp: string }
export type ForeignFile = { file: string; lines: string[] }
export type CheckErrors = { check: string; name: string; files: ForeignFile[] }
export type ProbeResult = { removed?: string[]; tolerated?: Tolerated[] } & (
  | { ok: true }
  | { reason: 'foreign-errors'; byCheck: CheckErrors[] }
  | { reason: 'check-aborted'; check: string; out: string }
  | { reason: 'worktree-failed' | 'cleanup-failed'; out: string }
  | { reason: 'invalid-list' | 'unknown-id' | 'list-entry-missing' | 'uses-unreadable' }
)
export declare function probeRemoval(options: {
  root: string
  tools: string
  id: string
  log: (text: string) => void
  /** Wo die Kopie entsteht; Vorgabe das temporäre Verzeichnis des Systems. */
  tmp?: string
}): Promise<ProbeResult>
/** Löst die Junction `node_modules` in `copy`; scheitert das, bleibt die Kopie stehen. */
export declare function releaseJunction(copy: string): { ok: true } | { reason: 'cleanup-failed'; out: string }
export declare function reportLines(id: string, result: ProbeResult, perFile?: number): string[]
