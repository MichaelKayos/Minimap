// Typen für electron.vite.config.ts und die Unit-Tests (tsc liest .mjs ohne allowJs nicht).
import type { Plugin } from 'vite'

export interface EntryReport {
  name: string
  entry: string
  eagerBytes: number
  eagerFiles: number
  eagerSource: { texts: number; code: number }
  eagerModules: string[]
  eagerPackages: string[]
  bundledPackages: string[]
}
export declare function entryReport(bundle: Record<string, unknown>, root?: string): EntryReport | undefined
export declare function entryReportPlugin(): Plugin
