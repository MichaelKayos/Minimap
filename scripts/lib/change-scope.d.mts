// Typen für tests/unit/scripts/change-scope.test.ts (tsc liest .mjs ohne allowJs nicht).
export type Git = (args: string[]) => { status: number | null; stdout: string }
export declare function touchesCode(files: string[]): boolean
export declare function mainMergeBase(git: Git): string | null
export declare function changedFiles(git: Git, ref?: string): string[] | null
export declare function skipsFallow(git: Git, args: string[]): boolean
