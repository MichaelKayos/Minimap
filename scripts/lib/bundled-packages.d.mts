// Typen für tests/unit/scripts/bundled-packages.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function toolingDependencies(fallowrcText: string): string[]
export declare function unlistedBundledPackages(
  reports: { bundledPackages: string[] }[],
  devDependencies: Record<string, string>,
  listed: string[]
): string[]
