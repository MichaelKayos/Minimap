import type { Case, Verdict } from './e2e-expected.mjs'

export type RepeatPlan = { cases: Case[] } | { reason: 'none' | 'beyond-cases' } | { reason: 'too-many'; count: number }
export type RepeatOutcome = 'red' | 'flaky' | 'not-run' | 'skipped'
export type RepeatedCase = { path: string; outcome: RepeatOutcome; output: string }
export declare const REPEAT_SETTING: string
export declare const REPEAT_LIMIT: number
export declare const REPEAT_BUDGET_MS: number
export declare function tracePasses(setting: string | undefined): {
  first: string | undefined
  repeat: string | undefined
}
export declare function repeatPlan(verdict: Verdict | undefined, limit?: number): RepeatPlan
export declare function repeatOutcome(verdict: Verdict | undefined): Exclude<RepeatOutcome, 'skipped'>
export declare function planLine(plan: RepeatPlan): string | undefined
export declare const OUTCOME_LABEL: Record<RepeatOutcome, string>
export declare function repeatLines(entries: readonly RepeatedCase[]): string[]
export declare function readRepeats(summary: unknown): RepeatedCase[]
