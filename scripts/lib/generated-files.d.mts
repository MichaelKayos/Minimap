export declare const GENERATED_ROOTS: readonly string[]
export declare const KEPT_RUNS: number
export declare const COLLECTING: readonly { path: string; keep: number; days: number }[]
export declare function expired<T extends { name: string; modified: number }>(
  entries: readonly T[],
  rule: { keep: number; days: number },
  now: number
): T[]
export declare function entriesOf(folder: string): Promise<{ name: string; modified: number }[]>
export declare function sizeOf(path: string): Promise<number>
export declare function newRunFolder(artifacts: string, prefix?: string): Promise<string>
