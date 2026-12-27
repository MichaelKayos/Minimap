// Typen für tests/unit/scripts/package-check.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function jobObjectProblem(packaged: string, built: string): string | undefined
export declare function macProgramPath(app: string, productName?: string): string
export declare function nodePtyVersionProblem(nodePty: string, wanted: string): string | undefined
export declare function ripgrepProblem(resources: string, target: string): string | undefined
export declare function ripgrepRunProblem(
  program: string,
  target: string,
  run?: (program: string) => string,
  host?: string
): string | undefined
export declare function ripgrepProgram(resources: string, target: string): string
export declare function inboxPackageProblems(resources: string, program: string): string[]
export declare function phonePageProblem(resources: string): string | undefined
