// Typen für tests/unit/scripts/parallel-steps.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Step = { name: string; file: string; args: string[] }
export type ProjectCheck = Step & { project: string }
export declare function projectChecks(node: string, root: string, options: { incremental: boolean }): ProjectCheck[]
export declare function typecheckSteps(node: string, root: string): Step[]
export declare function checkFastSteps(node: string, root: string, changed: string[]): Step[]
export declare function runSteps(
  steps: Step[],
  run: (step: Step) => Promise<{ code: number | null; out: string }>,
  io: { log: (text: string) => void; now: () => number }
): Promise<{ ok: boolean; failed: string[] }>
export declare function runStepsInTerminal(steps: Step[], root: string): Promise<number>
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
