// Typen für tests/unit/scripts/nachtlauf-noetig.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function nightlyNeeded(
  event: string,
  sha: string,
  runs: readonly { head_sha?: unknown; event?: unknown; conclusion?: unknown }[]
): boolean
