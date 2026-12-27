// Typen für tests/unit/scripts/audit-report.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function judgeAudit(text: string): { exit: 0 | 1 | 2; message: string }
export declare function judgeAuditRun(run: { status: number | null; stdout: string; error?: Error }): {
  exit: number
  message: string
}
