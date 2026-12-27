export declare const TIMINGS_LABEL: string
export declare function parseRunIds(
  values: readonly string[]
): number[] | { reason: 'missing-run' } | { reason: 'invalid-run'; value: string }
export declare function timingsArtifacts(names: readonly string[]): string[]
export declare function parseParts(text: string): number[] | undefined
export declare function openIssueNumber(text: string): number | undefined
export interface TimingsShift {
  before: readonly number[]
  after: readonly number[]
  shift: number
}
export declare function planTimingsIssue(
  open: number | undefined,
  shift: TimingsShift,
  run: { id: number; url: string }
): { action: 'create'; title: string; body: string } | { action: 'comment'; number: number; body: string }
