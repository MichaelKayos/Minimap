/**
 * Was in einer Sandbox läuft, gezählt für die Rückfragen beim Beenden (sandbox-projekt/09) und vor „Sandbox löschen …“
 * (sandbox-projekt/08). Ändert nichts.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { SandboxGuard } from './guard'
import { untilAborted } from '../../shared/util/until-aborted'
import type { RunningThere, SandboxWorkers } from './workers'

/** `foreign`: Fremdes arbeitet dort, oder es lässt sich nicht nachsehen. `unknown`: Die Zeit reichte nicht. */
type SandboxWork = RunningThere | 'foreign' | 'unknown'

export type SandboxWorkOf = (path: AbsolutePath, signal: AbortSignal) => Promise<SandboxWork>

export function createSandboxWorkOf({
  guard,
  workers
}: {
  guard: Pick<SandboxGuard, 'check' | 'reachOf'>
  workers: Pick<SandboxWorkers, 'count'>
}): SandboxWorkOf {
  async function read(path: AbsolutePath, signal: AbortSignal): Promise<SandboxWork> {
    const checked = await guard.check(path)
    if ('reason' in checked) return 'unknown'
    const { reach, linked } = await guard.reachOf(checked)
    // Wie `guard.look`: Ohne lesbares Verzeichnis könnte in einem unbekannten Worktree jemand arbeiten.
    return linked ? workers.count(reach, signal) : 'foreign'
  }
  return (path, signal) => untilAborted<SandboxWork>(read(path, signal), signal, 'unknown')
}
