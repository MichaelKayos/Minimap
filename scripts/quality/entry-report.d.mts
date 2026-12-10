// Typen für electron.vite.config.ts und die Unit-Tests (tsc liest .mjs ohne allowJs nicht).
import type { Plugin } from 'vite'

export interface EntryReport {
  name: string
  entry: string
  eagerBytes: number
  eagerPackages: string[]
  bundledPackages: string[]
}
export declare function entryReport(bundle: Record<string, unknown>): EntryReport | undefined
export declare function entryReportPlugin(): Plugin
