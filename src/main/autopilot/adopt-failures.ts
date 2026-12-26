/**
 * Fehlstarts nach `launched` bekommen die Session, die im Worktree ihres Tickets auftaucht (`adoptedFailures`); sie trägt
 * danach das Zeichen „automatisch“ und belegt ihren Platz, auch wenn der Fehlstart wegfällt (Q43).
 */
import { adoptedFailures } from '../../shared/autopilot/slots'
import type { AutopilotMemory } from '../../shared/autopilot/watch'
import type { AbsolutePath } from '../../shared/brands'
import type { Session } from '../../shared/session'
import type { limitStore } from './limit-store'
import type { AutopilotDependencies } from './watcher-dependencies'

export function failureAdoption(
  deps: Pick<AutopilotDependencies, 'now' | 'platform' | 'markAutomatic'>,
  store: Pick<ReturnType<typeof limitStore>, 'saveMemory'>
) {
  return (environmentPath: AbsolutePath, memory: AutopilotMemory, sessions: readonly Session[]): AutopilotMemory => {
    const failures = adoptedFailures(memory.failures, sessions, { now: deps.now(), platform: deps.platform })
    if (failures === memory.failures) return memory
    failures.forEach(({ sessionId }, at) => {
      if (sessionId !== undefined && memory.failures[at]?.sessionId === undefined) deps.markAutomatic(sessionId)
    })
    const next = { ...memory, failures: [...failures] }
    store.saveMemory(environmentPath, next)
    return next
  }
}
