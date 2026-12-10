/**
 * Abweichungen von dem, was die App von Claude Code kennt: unbekannte Arten,
 * Status und Zustände in `claude agents --json`, dazu Zeilen, die sich nicht
 * lesen ließen. Nur die Art der Abweichung, nie ein Wert oder Text aus der Session.
 */
import type { ListedAgent } from './claude-cli'

export type DeviationKind = 'unknown-kind' | 'unknown-status' | 'unknown-state' | 'unreadable-line'

const knownKinds: ReadonlySet<unknown> = new Set(['interactive', 'background'])
const knownStatus: ReadonlySet<unknown> = new Set(['busy', 'waiting', 'idle'])
const knownStates: ReadonlySet<unknown> = new Set(['working', 'blocked', 'done', 'stopped', 'failed'])

/** Wie oft jede Art von Abweichung in der Liste vorkommt. Fehlende Werte gelten nicht als Abweichung. */
export function deviationsOf(agents: readonly ListedAgent[]): Map<DeviationKind, number> {
  const found = new Map<DeviationKind, number>()
  const note = (kind: DeviationKind): void => void found.set(kind, (found.get(kind) ?? 0) + 1)
  for (const { kind, status, state } of agents) {
    if (kind !== undefined && !knownKinds.has(kind)) note('unknown-kind')
    if (status !== undefined && !knownStatus.has(status)) note('unknown-status')
    if (state !== undefined && !knownStates.has(state)) note('unknown-state')
  }
  return found
}
