// Typen für tests/unit/scripts/release-draft.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Problem = { problem: string }
export type System = 'windows' | 'macos' | 'linux'
export declare function runMarker(runId: string | number): string
export declare function releaseParts(
  names: string[],
  version: string,
  sha: string
): { present: System[]; missing: System[] } | Problem
export declare function draftPlan(
  releases: { tag_name?: unknown; draft?: unknown; body?: string | null }[],
  tag: string,
  runId: string | number
): { mode: 'create' | 'update' } | Problem
