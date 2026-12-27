// Typen für tests/unit/scripts/ci-package.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Problem = { problem: string }
export declare function runKind(art: string | undefined): { kind: 'ci' | 'beta' } | Problem
export declare function ciVersion(
  packageVersion: string,
  runNumber: string | number | undefined,
  kind?: string
): { version: string } | Problem
export declare function ciOutputs(
  packageVersion: string,
  runNumber: string | undefined,
  commit: string | undefined,
  art?: string
): { text: string } | Problem
export declare function parseCiArgs(argv: string[]): { version: string; sha: string; out: string } | Problem
export declare function builderArgs(platform: string, version: string): string[] | undefined
export declare function packageFileName(platform: string, version: string, sha: string): string
export declare function builtPackage(names: string[], platform: string, version: string): { name: string } | Problem
