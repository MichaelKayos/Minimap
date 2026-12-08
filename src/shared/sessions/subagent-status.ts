/** Was ein Subagent gerade tut, aus seinen Dateien und dem Ort seiner Session. */
import type { SubagentStatus } from '../session'

/**
 * `ending` ist die Gegenprobe aus dem Eltern-Transkript. Die Formen entsprechen
 * `SubagentMeta` und `Ending` aus `src/main/ports/claude-data.ts`.
 */
export function subagentStatus(
  meta: { ended: boolean },
  ending: { at: number; ended: boolean } | undefined,
  parentRuns: boolean
): SubagentStatus {
  if (meta.ended || ending?.ended) return 'finished'
  return parentRuns ? 'running' : 'unknown'
}
