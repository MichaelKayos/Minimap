// Typen für tests/unit/scripts/parallel-steps.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Step = { name: string; file: string; args: string[] }
export type ProjectCheck = Step & { project: string }
export declare function projectChecks(node: string, root: string, options: { incremental: boolean }): ProjectCheck[]
export declare const FAST_PROJECTS: string[]
export declare const SKIPPED_WHEN_SMALL: string[]
export declare function typecheckSteps(node: string, root: string, options?: { small?: boolean }): Step[]
export declare function checkFastLanes(
  node: string,
  root: string,
  changed: string[],
  scope?: { code?: boolean; readers?: string[]; small?: boolean }
): Step[][][]
export declare function oneLane(lanes: Step[][][]): Step[][][]
export declare function skippedLines(skipped: string[]): string
export declare function runSteps(
  steps: Step[],
  run: (step: Step) => Promise<{ code: number | null; out: string }>,
  io: { log: (text: string) => void; now: () => number }
): Promise<{ ok: boolean; failed: string[] }>
export declare function checkPhases(node: string, npmCli: string): Step[][][]
export declare function runLane(
  lane: Step[],
  run: (step: Step) => Promise<{ code: number | null; out: string }>,
  now: () => number
): Promise<{ code: number | null; out: string }>
export declare function runPhases(
  phases: Step[][][],
  run: (step: Step) => Promise<{ code: number | null; out: string }>,
  io: { log: (text: string) => void; now: () => number }
): Promise<{ ok: boolean; failed: string[] }>
export declare function runPhasesInTerminal(phases: Step[][][], root: string): Promise<number>
export declare function runLanes(
  lanes: Step[][][],
  run: (step: Step) => Promise<{ code: number | null; out: string }>,
  io: { log: (text: string) => void; now: () => number }
): Promise<{ ok: boolean; failed: string[] }>
export declare function runLanesInTerminal(lanes: Step[][][], root: string, skipped?: string[]): Promise<number>
