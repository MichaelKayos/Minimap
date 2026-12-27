import type { Changes } from './sources.mjs'

export function runDiagrams(
  argv: readonly string[],
  browser?: string | null,
  changesOf?: (root: string, revision: string) => Promise<Changes>
): Promise<{ exitCode: number; result: Record<string, unknown> }>
