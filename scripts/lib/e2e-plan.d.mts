export declare function e2eJobs(requested: string | undefined, machine: { cores: number; freeBytes: number }): number
export declare function reportName(
  stage: string,
  part: string | undefined,
  kind?: 'result' | 'list' | 'verdict' | 'contract-mismatches' | 'wiederholung'
): string
export declare function outputName(stage: string, part: string | undefined): string
export declare function e2eParts(
  jobs: number,
  chunks?: readonly { files: readonly string[] }[]
): { label: string; args: string[]; verdict?: string }[]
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
export declare const SPEC_FOLDERS: string[]
export declare function stageSpecs(e2e: string): string[]
export declare const SHIFT_LIMIT: number
export declare function timingShift(
  specs: readonly string[],
  known: Readonly<Record<string, number>>,
  next: Readonly<Record<string, number>>,
  parts: number
): { before: number[]; after: number[]; shift: number }
