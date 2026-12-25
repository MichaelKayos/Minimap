import type { DiagramDocument } from '../../src/shared/diagrams/document.ts'

export type Changes = { state: 'known'; paths: ReadonlySet<string> } | { state: 'no_git' | 'unknown_revision' }

export function changedSince(root: string, revision: string): Promise<Changes>

interface Place {
  diagram: string
  id: string
  source: string
}

export function checkSources(
  document: DiagramDocument,
  root: string,
  changesOf?: (root: string, revision: string) => Promise<Changes>
): Promise<{
  changes: { since: string; state: Changes['state'] }
  missingSources: (Place & { problem: string })[]
  staleSources: Place[]
  checkedSources: number
  sources: (Place & { text: string; hint?: string })[]
}>
