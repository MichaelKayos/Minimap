import type { SessionId } from '../../shared/brands'
import type { BackgroundTurnControl } from '../ports/agent-provider'
/**
 * Fortsetzen mit `claude --bg --resume` weckt die Session wie jedes Fortsetzen:
 * Erst wenn sie noch gestoppt ist, bekommt sie ein neues Token (S10), sonst
 * hinge ihr MCP-Prozess an einem verbrauchten (`no-token`).
 */
export function resumeAutopilot(
  background: BackgroundTurnControl,
  wake: ((session: SessionId) => Promise<void>) | undefined,
  permits: () => boolean,
  ...[sessionId, attachId, cwd, answer, stillStopped]: Parameters<BackgroundTurnControl['resume']>
) {
  if (!permits()) return Promise.resolve({ reason: 'failed' } as const)
  return background.resume(sessionId, attachId, cwd, answer, async () => {
    if (!(await stillStopped()) || !permits()) return false
    await wake?.(sessionId)
    return permits()
  })
}
