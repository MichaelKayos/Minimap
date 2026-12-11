/**
 * Baustein „Fortsetzen“: führt eine Session weiter, die nirgends läuft. Die App
 * wählt den Befehl selbst und macht nie eine Kopie. Danach läuft die Session im
 * Hintergrund und wird angehängt wie jede andere.
 *
 * - Im Hintergrund gestoppt: `claude attach <kurze ID>` weckt sie. Läuft sie
 *   doch in einem Terminal, lehnt der Befehl ab.
 * - Sonst: `claude --bg --resume <ID>`, dann Anhängen. Nicht `claude --resume`
 *   im eigenen Terminal: Dann endete die Session mit dem Fenster, und eine
 *   woanders laufende bekäme einen zweiten Schreiber.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ResumeSessionResult } from '../../shared/session'
import { messages } from '../../shared/i18n/current'
import { Failed, failureOf } from '../../shared/failure'
import { worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import { isFolder } from '../environment'
import type { AttachId, ClaudeCli } from '../ports/claude-cli'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Whereabouts } from './activity'
import type { Terminals } from '../terminal'
import type { Page } from '../ports/page'

export interface ResumeDependencies {
  cli: Pick<ClaudeCli, 'resumeInBackground' | 'stop' | 'remove'>
  /** Prüft den Arbeitsordner der Session. */
  files: Pick<EnvironmentFiles, 'folderAt'>
  whereabouts(sessionId: SessionId): Promise<Whereabouts>
  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
  cwdInEnvironment(environmentPath: AbsolutePath, sessionId: SessionId): Promise<AbsolutePath | undefined>
  /** Liegt der Arbeitsordner in einem aufgeräumten Worktree (worktree-management/11)? Dann nur lesbar. */
  inRemovedWorktree(environmentPath: string, cwd: string): boolean
  sessionIdOf(attachId: string): Promise<string | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: SessionId): Promise<SessionId | undefined>
  /**
   * Ihr Prozess startet erst noch und steht so lange unter einer vorläufigen
   * Session-ID in `claude agents`: Die zählt nicht als eigene Session (`activity.ts`).
   */
  holdStarting(attachId: AttachId, sessionId: SessionId): void
  /**
   * Der Worktree der Umgebung, in dem der Arbeitsordner liegt, mit Port-Block
   * (worktree-management/07); `undefined` im Hauptordner. Fortgesetzt bekommt
   * die Session dieselben Variablen wie beim Start.
   */
  worktreeOf(environmentPath: string, cwd: string): Promise<AgentWorktree | undefined>
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): je Session ein
   * Fortsetzen; danach bleibt sie dem Fenster reserviert, bis es sie anhängt.
   */
  terminals: Pick<Terminals, 'beginResume'>
}

/** Was beim Anhängen nach dem Fortsetzen gilt. */
interface ResumeClaim {
  /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
  attachId?: AttachId | undefined
}

/**
 * Der Eintrag entsteht ohne Warten: So kommt kein zweiter Start dazwischen. Ein
 * Doppelklick bekommt das Ergebnis des laufenden; ist die Session in der App
 * offen, gilt sie als fortgesetzt.
 */
export function resumeSession(
  deps: ResumeDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId,
  owner: Page
): Promise<ResumeSessionResult> {
  const begun = deps.terminals.beginResume(sessionId, owner, () => resume(deps, environmentPath, sessionId))
  if (begun === 'elsewhere') return Promise.resolve({ outcome: 'elsewhere' })
  if (begun === 'attached') return Promise.resolve({ outcome: 'resumed' })
  return begun.then(
    (): ResumeSessionResult => ({ outcome: 'resumed' }),
    (error: unknown): ResumeSessionResult => ({ outcome: 'failed', failure: failureOf(error) })
  )
}

/** Prüft den Ort direkt vor dem Start und startet, was nötig ist. */
async function resume(
  deps: ResumeDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId
): Promise<ResumeClaim> {
  // Bei einer unbekannten ID legte `claude --bg --resume` eine leere Session an.
  const cwd = /^[\w-]+$/.test(sessionId) ? await deps.cwdInEnvironment(environmentPath, sessionId) : undefined
  if (!cwd) throw new Failed('gone', messages().failures.resume.noHistory)
  // Auch wenn es den Ordner wieder gibt: Er ist nicht mehr der Worktree der Session.
  if (deps.inRemovedWorktree(environmentPath, cwd)) throw new Failed('gone', messages().failures.resume.worktreeRemoved)
  // Die Session übernimmt den Ordner, in dem der Befehl läuft.
  if (!(await isFolder(deps.files, cwd))) throw new Failed('gone', messages().failures.resume.folderMissing(cwd))

  // Nach allem anderen Warten, damit bis zum Start wenig Zeit vergeht.
  const found = await deps.whereabouts(sessionId)
  if (found.running) {
    // Im Hintergrund genügt das Anhängen.
    if (found.location === 'background') return {}
    throw new Failed(
      'elsewhere',
      found.location === 'terminal' ? messages().failures.resume.inTerminal : messages().failures.resume.elsewhere
    )
  }
  // Läuft sie unter einer neuen ID, entstünde aus der alten eine zweite. Die
  // Liste eines Fensters kann dafür noch zu alt sein. Erst nach der Abfrage
  // oben: So fällt auch ein `/bg` auf, das bis dahin kam.
  if (await runsUnderNewId(deps, sessionId)) {
    throw new Failed('elsewhere', messages().failures.resume.newId)
  }
  if (found.stoppedAttachId) {
    // `claude attach` weckt sie gleich; ihr Prozess startet erst dann.
    deps.holdStarting(found.stoppedAttachId, sessionId)
    return { attachId: found.stoppedAttachId }
  }
  const worktree = await deps.worktreeOf(environmentPath, cwd)
  await resumeInBackground(deps, sessionId, cwd, worktree && worktreeEnvironment(worktree))
  return {}
}

async function runsUnderNewId(
  { continuationOf, whereabouts }: ResumeDependencies,
  sessionId: SessionId
): Promise<boolean> {
  const seen = new Set([sessionId])
  let next = await continuationOf(sessionId)
  while (next && !seen.has(next)) {
    seen.add(next)
    if ((await whereabouts(next)).running) return true
    next = await continuationOf(next)
  }
  return false
}

async function resumeInBackground(
  { cli, sessionIdOf, holdStarting }: ResumeDependencies,
  sessionId: SessionId,
  cwd: string,
  env: Readonly<Record<string, string>> | undefined
): Promise<void> {
  const { attachId, output, copy } = await cli.resumeInBackground(sessionId, cwd, env)
  // Lief die Session doch schon, startet `claude` stattdessen eine Kopie. Das
  // sagt seine Ausgabe, und die ID danach ist eine andere. Eins davon genügt.
  if (copy) await rejectCopy(cli, attachId, output)
  const unchecked = (message: string): Error => new Failed('cli-failed', `${message}\n${output}`)
  const startedId = await sessionIdOf(attachId).catch((error: unknown) => {
    throw unchecked(messages().failures.resume.listFailed(attachId, String(error)))
  })
  if (!startedId) throw unchecked(messages().failures.resume.notListed(attachId))
  if (startedId !== sessionId) await rejectCopy(cli, attachId, output)
  // Erst nach der Prüfung auf eine Kopie: Die hat auch eine andere ID.
  holdStarting(attachId, sessionId)
}

/** Räumt die Kopie weg und wirft immer, mit der Auskunft, was aus ihr wurde. */
async function rejectCopy(cli: Pick<ClaudeCli, 'stop' | 'remove'>, attachId: AttachId, output: string): Promise<never> {
  const removed = await cli
    .stop(attachId)
    .then(async ({ exitCode }) => exitCode === 0 && (await cli.remove(attachId)).exitCode === 0)
    .catch(() => false)
  throw new Failed('cli-failed', `${messages().failures.resume.copy(attachId, removed)}\n${output}`)
}
