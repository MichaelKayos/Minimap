import type { Impact } from './e2e-impact.mjs'

export declare const AREAS: readonly (readonly [string, readonly string[]])[]
export declare function affectedSpecs(
  changed: readonly string[],
  specs: readonly string[],
  impact?: Impact
): { scope: 'all'; path: string } | { scope: 'core' } | { scope: 'files'; files: string[] }
export declare const CI_PARTS: number
export declare const CI_PART_SECONDS: number
type CiSelection = { scope: 'all' | 'core' | 'files'; reason?: string; files: string[]; parts: number }
export declare function ciSelection(
  changed: readonly string[],
  specs: readonly string[],
  timings: Readonly<Record<string, number>>,
  impact?: Impact
): CiSelection
export declare function ciSelectionOutput(selection: { files: readonly string[]; parts: number }): string
export declare function ciSelectionLine(selection: CiSelection): string
