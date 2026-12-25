import type { Finding } from './nachtlauf.mjs'

export type Intervention = { system: string; detail: string; kind: string; message: string; during: string }
export declare function interventionsFromReports(reports: readonly { path: string; data: unknown }[]): Intervention[]
export declare function findingsFromInterventions(interventions: readonly Intervention[], workflow: string): Finding[]
export declare function interventionMarkdown(interventions: readonly Intervention[]): string
