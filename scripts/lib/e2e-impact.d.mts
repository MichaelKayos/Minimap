// Typen für tests/unit/scripts/e2e-impact.test.ts und e2e-affected.d.mts (tsc liest .mjs ohne allowJs nicht).
export type Impact = {
  version: 1
  commit: string
  specs: readonly string[]
  global: readonly string[]
  files: Readonly<Record<string, readonly number[]>>
}
export type ImpactRecord = {
  startup: readonly string[]
  specs: Readonly<Record<string, readonly string[]>>
  lost?: readonly string[]
}
export declare const START: string
export declare function lineStarts(text: string): number[]
export declare function positionAt(starts: readonly number[], offset: number): { line: number; column: number }
export declare function repoSource(mapDir: string, source: string, root: string): string | undefined
export declare function executedOffsets(
  functions: readonly { functionName: string; ranges: readonly { startOffset: number; count: number }[] }[]
): number[]
export declare function readImpact(data: unknown): Impact | undefined
export declare function loadImpact(file: string): Impact | undefined
export declare function buildImpact(
  records: readonly ImpactRecord[],
  options: { commit: string; share?: number }
): Impact
export declare function impactSpecs(
  impact: Impact,
  path: string,
  specs: readonly string[]
): { kind: 'all' } | { kind: 'none' } | { kind: 'files'; files: string[] }
export declare function compareImpact(
  first: Impact,
  second: Impact
): { files: number; same: number; differing: string[]; globalOnlyFirst: string[]; globalOnlySecond: string[] }
export declare function impactRunArgs(args: readonly string[]): string[]
