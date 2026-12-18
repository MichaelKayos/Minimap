// Typen für tests/unit/scripts/release-notes.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function releaseNotes(input: {
  version: string | undefined
  commit: string | undefined
  repo: string | undefined
  runId: string | number | undefined
  missing?: string[]
}): { text: string } | { problem: string }
