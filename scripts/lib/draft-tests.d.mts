// Typen für tests/unit/scripts/draft-tests.test.ts (tsc liest .mjs ohne allowJs nicht).
import type { Step } from './parallel-steps.mjs'

export declare function draftTestParts(files: string[]): number
export declare function draftTestOutput(text: string): string
export declare function draftTestSteps(
  node: string,
  root: string,
  selection: { files: string[]; sources: { path: string; text: string }[]; base: string; part: string }
): Step[]
