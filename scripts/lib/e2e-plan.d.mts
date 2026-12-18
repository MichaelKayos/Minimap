export declare function e2eJobs(requested: string | undefined, machine: { cores: number; freeBytes: number }): number
export declare function reportName(stage: string, part: string | undefined): string
export declare function e2eParts(
  jobs: number,
  chunks?: readonly { files: readonly string[] }[]
): { label: string; args: string[]; report?: string }[]
export declare function e2eChunks(
  specs: readonly string[],
  timings: Readonly<Record<string, number>>,
  parts: number
): { files: string[]; seconds: number }[] | undefined
export declare function timedShard(
  specs: readonly string[],
  timings: Readonly<Record<string, number>>,
  index: number,
  total: number
): string[] | undefined
export declare const KERN: string[]
export declare function e2eFiles(argv: readonly string[]): string[] | undefined
export declare function fileFilters(names: readonly string[]): string[] | undefined
export declare const SPEC_SUFFIX: string
export declare const MAX_REPEATS: number
export declare function failedTests(report: unknown): { file: string; title: string }[]
export declare const SPEC_FOLDERS: string[]
export declare function stageSpecs(e2e: string): string[]
