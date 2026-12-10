// Typen für tests/unit/scripts/health-ceiling.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function judgeHealth(
  report: {
    summary: { functions_above_threshold: number; istanbul_matched: number }
    findings: { path: string; line: number; name: string }[]
  },
  max: number,
  ci?: boolean
): { status: 'ok' | 'unmeasured' | 'lower' | 'over'; exit: 0 | 1; message: string }
