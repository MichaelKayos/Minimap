/** Was ein Subagent gerade tut, aus seinen Dateien und dem Ort seiner Session. */
import type { SubagentStatus } from '../../shared/session'
import type { Ending, SubagentMeta } from '../ports/claude-data'

/** `ending` ist die Gegenprobe aus dem Eltern-Transkript. */
export function subagentStatus(
  meta: Pick<SubagentMeta, 'ended'>,
  ending: Ending | undefined,
  parentRuns: boolean
): SubagentStatus {
  if (meta.ended || ending?.ended) return 'finished'
  return parentRuns ? 'running' : 'unknown'
}
