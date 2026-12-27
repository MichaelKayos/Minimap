export declare function liveRoot(base?: string): string
export declare function parseLiveArgs(argv: readonly string[]): {
  command: string
  words: string[]
  flags: Record<string, string | true>
}
export declare function seedProfile(folder: string | undefined, now: number): Record<string, string>
export declare function devArgs(port: number, profile: string | undefined): string[]
export declare function sheetGrid(count: number, columns?: number): { cols: number; rows: number }
export declare function startOptions(flags: Record<string, string | true>): {
  port: number
  real: boolean
  folder: string | undefined
}
export declare function filmOptions(flags: Record<string, string | true>): {
  frames: number
  every: number
  step: number
  clip: string | undefined
}
export declare function pngWidth(bytes: Uint8Array): number
export declare function sheetColumns(width: number): number
export type ProcessRow = { pid: number; ppid: number; command: string }
export declare function parsePs(text: string): ProcessRow[]
export declare function parseCimJson(json: string): ProcessRow[]
export declare function attachedSessions(processes: ProcessRow[], root: number): string[]
