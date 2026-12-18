export declare const AREAS: readonly (readonly [string, readonly string[]])[]
export declare function affectedSpecs(
  changed: readonly string[],
  specs: readonly string[]
): { scope: 'all'; path: string } | { scope: 'core' } | { scope: 'files'; files: string[] }
