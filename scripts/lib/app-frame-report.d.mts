// Typen für tests/unit/scripts/app-frame-report.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function readBoundaryReport(
  text: string
): { found: string[]; message?: undefined } | { found?: undefined; message: string }
