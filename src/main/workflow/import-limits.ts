/**
 * Grenzen der Quelle eines Imports fremder Anforderungen (workflow-board/60):
 * genug für große Vaults, nicht genug, um den Hauptprozess zu fluten. Übersicht
 * und Plan rechnet der Worker des Import-Planers; der Hauptprozess kopiert die
 * Dateien nur hinüber und den Plan zurück (Lasttest
 * `tests/unit/main/adapters/import-planner/import-planner.load.test.ts`).
 */
import type { MarkdownSourceLimits } from '../ports/markdown-source'

export const IMPORT_SOURCE_LIMITS: MarkdownSourceLimits = {
  maxFiles: 5_000,
  maxFileBytes: 1_000_000,
  maxTotalBytes: 50_000_000
}
