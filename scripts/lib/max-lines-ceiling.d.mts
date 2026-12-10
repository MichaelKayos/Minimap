// Typen für tests/unit/scripts/max-lines-ceiling.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function maxLinesFiles(results: { filePath: string; messages: { ruleId: string | null }[] }[]): string[]
export declare function judgeMaxLines(
  files: string[],
  max: number
): { status: 'ok' | 'lower' | 'over'; exit: 0 | 1; message: string }
export declare function judgeMissingMaxLinesReport(ci?: boolean): { status: 'unmeasured'; exit: 0 | 1; message: string }
