import type { AbsolutePath, SessionId, EntryPath } from '../../shared/brands'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import { gitFolder } from '../../shared/git/worktrees'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { writeTicket, type BoardWrite } from '../workflow'

type StartPlan = { config: WorkflowConfig; entry: EntryPath; stage: string | undefined }
type LinkDependencies = { files: BoardWrite['files']; board: BoardWrite['state']; language(): BoardWrite['language'] }

export async function linkStarted(
  deps: LinkDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  sessionId: SessionId,
  worktree: string
): Promise<UnattendedStartOutcome> {
  const session = { sessionId, worktree }
  return (await linked(deps, environmentPath, plan, session))
    ? session
    : { reason: 'link-failed', ...session, launched: true }
}

/**
 * Schreibt `stage` und `sessions:` in die Kopie des Tickets im Worktree, nie
 * in den Hauptordner (Q11, Q12); ohne `hash`: auf dem Stand, den es dort liest.
 * `false`, wenn das nicht gelang, auch nach einem Wurf: Die Session läuft dann,
 * aber das Ticket steht weiter in der Auslöserspalte (Q76).
 */
async function linked(
  deps: LinkDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  { sessionId, worktree }: { sessionId: SessionId; worktree: string }
): Promise<boolean> {
  const write: BoardWrite = {
    state: deps.board,
    files: deps.files,
    environmentPath,
    config: plan.config,
    language: deps.language()
  }
  try {
    const result = await writeTicket(
      write,
      plan.entry,
      undefined,
      { kind: 'linkSession', sessionId, stage: plan.stage },
      gitFolder(worktree)
    )
    return result.kind === 'saved'
  } catch {
    return false
  }
}
