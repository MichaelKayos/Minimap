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
 * - Ohne Nutzer, mit einem Auftrag (`resumeWithPrompt`, workflows/84): `claude --bg --resume <ID> -- <Auftrag>`, nur für
 *   eine im Hintergrund gestoppte Session, die nirgends offen ist.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ResumeSessionResult } from '../../shared/session'
import { messages } from '../../shared/i18n/current'
import type { Failure } from '../../shared/failure'
import { worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import { isFolder } from '../environment'
import type { DirectTerminalSessions, TerminalCommand } from '../ports/agent-provider'
import type { AttachId, ClaudeCli } from '../ports/claude-cli'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Whereabouts } from './activity'
import type { Terminals } from '../terminal'
import type { WindowConnection } from '../ports/connection'
import type { SessionFolderUse } from './session-folder'
import { backgroundWriter, launchAttempt, type ManualWriter } from './background-writer'

export interface ResumeDependencies extends SessionFolderUse, ManualWriter {
  terminalAllowed?: (root: string, cwd?: string, model?: string, instanceId?: string) => boolean
  service?: import('./session-service').SessionService | undefined
  onLaunch?: () => void
  canLaunch?: () => Promise<boolean>
  cli: Pick<ClaudeCli, 'resumeInBackground' | 'stop' | 'remove' | 'checkStart' | 'accountOf' | 'accountStop'>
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
  /**
   * Vor jedem Wecken (design-studio/24): Hat die Session das Studio-Werkzeug,
   * schreibt die App ihre Datei für `--mcp-config` mit neuem Token neu. Die
   * Session nimmt ihre gespeicherten Schalter mit; neue gäbe es nur als Kopie.
   */
  wake?: ((sessionId: SessionId) => Promise<void>) | undefined
  /** Direkter PTY-Anbieter für Sessions ohne Hintergrund-Attach. */
  directTerminalOf?: ((sessionId: SessionId) => Promise<DirectTerminalSessions | undefined | null>) | undefined
}

/** Was beim Anhängen nach dem Fortsetzen gilt. */
type ResumeClaim =
  | { failure: Failure }
  | {
      /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
      attachId?: AttachId | undefined
      /** Vorbereiteter direkter PTY-Befehl für Anbieter ohne Hintergrund-Attach. */
      directCommand?: { command: TerminalCommand; cwd: string; instanceId?: string | undefined } | undefined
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
  owner: WindowConnection
): Promise<ResumeSessionResult> {
  return deps.terminals.beginResume(sessionId, owner, () => resume(deps, environmentPath, sessionId))
}

export type PromptDependencies = Omit<ResumeDependencies, 'terminals'> & {
  terminals: Pick<Terminals, 'withBackgroundLease'>
}

/**
 * Weckt eine gestoppte Session ohne Nutzer mit `prompt` (workflows/84), mit denselben Prüfungen wie das Fortsetzen; kein
 * Fenster bekommt sie reserviert. `busy`: Nichts ist gestartet, ein neuer Versuch ist sicher. Nach einem unklaren Start
 * (`uncertainLaunch`) kann sie schon arbeiten.
 */
export async function resumeWithPrompt(
  deps: PromptDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId,
  prompt: string
): Promise<{ ok: true } | { failure: Failure }> {
  const claim = await deps.terminals.withBackgroundLease(sessionId, () =>
    resume(deps, environmentPath, sessionId, prompt)
  )
  if (!claim) return refused('busy', messages().failures.rename.changing)
  return 'failure' in claim ? { failure: claim.failure } : { ok: true }
}

/** Was die Prüfungen vor dem Start brauchen; den Zugang zur Session hält der Aufrufer. */
type ResumeChecks = Omit<ResumeDependencies, 'terminals'>

/** Hält die Ordnerreservierung bis zum Ende der letzten Startprüfung und des Fortsetzens. */
async function resume(
  deps: ResumeChecks,
  environmentPath: AbsolutePath,
  sessionId: SessionId,
  prompt?: string
): Promise<ResumeClaim> {
  // Bei einer unbekannten ID legte `claude --bg --resume` eine leere Session an.
  const cwd = /^[\w-]+$/.test(sessionId) ? await deps.cwdInEnvironment(environmentPath, sessionId) : undefined
  if (!cwd) return refused('gone', messages().failures.resume.noHistory)
  const direct = await deps.directTerminalOf?.(sessionId)
  if (
    direct === null ||
    (deps.terminalAllowed && !deps.terminalAllowed(environmentPath, cwd, undefined, direct?.instanceId))
  )
    return refused('invalid-input', messages().failures.common.executionDenied)
  // Auch wenn es den Ordner wieder gibt: Er ist nicht mehr der Worktree der Session.
  if (deps.inRemovedWorktree(environmentPath, cwd)) return refused('gone', messages().failures.resume.worktreeRemoved)
  const use = await deps.reserveWorktreeShell(cwd)
  if (!use) return refused('busy', messages().failures.common.removingWorktree)
  try {
    return await resumeInFolder({ deps, environmentPath, sessionId, cwd, direct, prompt })
  } finally {
    use.dispose()
  }
}

function refused(kind: Failure['kind'], message: string) {
  return { failure: { kind, message } }
}
interface ResumeContext {
  direct: DirectTerminalSessions | undefined
  deps: ResumeChecks
  /** Der Auftrag für ein Fortsetzen ohne Nutzer. */
  prompt?: string | undefined
  environmentPath: AbsolutePath
  sessionId: SessionId
  cwd: AbsolutePath
}
async function resumeInFolder(context: ResumeContext): Promise<ResumeClaim> {
  const { deps, environmentPath, sessionId, cwd } = context
  // Die Session übernimmt den Ordner, in dem der Befehl läuft.
  if (!(await isFolder(deps.files, cwd))) return refused('gone', messages().failures.resume.folderMissing(cwd))

  // Nach allem anderen Warten, damit bis zum Start wenig Zeit vergeht.
  const found = await deps.whereabouts(sessionId)
  if (found.running || !deps.reserveManual) return continueSession(context, found)
  const lease = await deps.reserveManual(cwd)
  if (!lease) return refused('busy', messages().nativeChat.writer.busy)
  const writer = backgroundWriter(deps, cwd, lease)
  try {
    // Während der Rückfrage kann sich die Session oder ihr Arbeitsordner geändert haben.
    if (
      (await deps.cwdInEnvironment(environmentPath, sessionId)) !== cwd ||
      deps.inRemovedWorktree(environmentPath, cwd)
    )
      return refused('gone', messages().failures.resume.noHistory)
    return await continueSession(context, await deps.whereabouts(sessionId), writer.accepted)
  } finally {
    writer.dispose()
  }
}

function claimRunning(found: Extract<Whereabouts, { running: true }>, hasDirect: boolean): ResumeClaim {
  // Im Hintergrund genügt das Anhängen; direkte PTY-Anbieter übernehmen nie fremde laufende Sessions.
  if (!hasDirect && found.location === 'background') return {}
  return refused(
    'elsewhere',
    found.location === 'terminal' ? messages().failures.resume.inTerminal : messages().failures.resume.elsewhere
  )
}

async function launchResumed(
  context: ResumeContext,
  direct: Awaited<ReturnType<NonNullable<ResumeDependencies['directTerminalOf']>>>,
  accepted?: ReturnType<typeof backgroundWriter>['accepted']
): Promise<ResumeClaim> {
  const { deps, environmentPath, sessionId, cwd } = context
  const worktree = await deps.worktreeOf(environmentPath, cwd)
  const failure = await checkLaunch(context, direct?.instanceId)
  if (failure) return failure
  const env = worktree && worktreeEnvironment(worktree)
  if (direct) {
    const built = await direct.resumeCommand(sessionId, cwd, env)
    return built.ok
      ? { directCommand: { command: built.value, cwd, ...(direct.instanceId && { instanceId: direct.instanceId }) } }
      : { failure: built.failure }
  }
  return resumeInBackground(context, env, accepted)
}

async function continueSession(
  context: ResumeContext,
  found: Whereabouts,
  accepted?: ReturnType<typeof backgroundWriter>['accepted']
): Promise<ResumeClaim> {
  const { deps, sessionId, direct, prompt } = context
  const attended = prompt === undefined
  if (found.running)
    return attended ? claimRunning(found, !!direct) : refused('elsewhere', messages().failures.resume.elsewhere)
  // Ohne den gestoppten Eintrag kennt die CLI ihre Rechte nicht mehr und nähme die der Einstellungen.
  if (!attended && (direct || !found.stoppedAttachId)) return refused('gone', messages().failures.resume.noHistory)
  // Läuft sie unter einer neuen ID, entstünde aus der alten eine zweite. Die
  // Liste eines Fensters kann dafür noch zu alt sein. Erst nach der Abfrage
  // oben: So fällt auch ein `/bg` auf, das bis dahin kam.
  if (await runsUnderNewId(deps, sessionId)) {
    return refused('elsewhere', messages().failures.resume.newId)
  }
  if (accepted) {
    const failure = await checkLaunch(context, direct?.instanceId)
    if (failure) return failure
  }
  await deps.wake?.(sessionId)
  if (attended && !direct && found.stoppedAttachId) return wakeStopped(context, found.stoppedAttachId)
  return launchResumed(context, direct, accepted)
}

/** Eine gestoppte Session weckt erst das Anhängen; davor darf ihr Konto nicht dagegen sprechen (mehrere-konten/04). */
async function wakeStopped(context: ResumeContext, attachId: AttachId): Promise<ResumeClaim> {
  const { deps, sessionId, cwd } = context
  const refusal = await checkLaunch(context)
  if (refusal) return refusal
  const failure = await deps.cli.checkStart?.({ path: 'claude.terminal', cwd }, sessionId)
  if (failure) return { failure }
  // `claude attach` weckt sie gleich; ihr Prozess startet erst dann.
  deps.holdStarting(attachId, sessionId)
  return { attachId }
}

async function checkLaunch({ deps, environmentPath: root, sessionId, cwd }: ResumeContext, instanceId?: string) {
  if (deps.canLaunch && !(await deps.canLaunch())) return refused('gone', messages().failures.common.launchDenied)
  if (deps.terminalAllowed && !deps.terminalAllowed(root, cwd, undefined, instanceId))
    return refused('invalid-input', messages().failures.common.executionDenied)
  // Im Projekt ausgeschaltet (D20): Eine laufende hängt sich weiter an, fortgesetzt wird keine.
  const account = instanceId ?? deps.cli.accountOf?.(sessionId) ?? DEFAULT_PROVIDER_ID
  const off = deps.cli.accountStop?.(root, account, cwd)
  if (off) return { failure: refusalFailure(off) }
}

async function runsUnderNewId({ continuationOf, whereabouts }: ResumeChecks, sessionId: SessionId): Promise<boolean> {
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
  { deps: { cli, sessionIdOf, holdStarting, onLaunch: notify }, sessionId, cwd, prompt }: ResumeContext,
  env: Readonly<Record<string, string>> | undefined,
  accepted?: ReturnType<typeof backgroundWriter>['accepted']
): Promise<ResumeClaim> {
  const launch = () => {
    notify?.()
    return prompt === undefined
      ? cli.resumeInBackground(sessionId, cwd, env)
      : cli.resumeInBackground(sessionId, cwd, env, prompt)
  }
  const reply = await launchAttempt(launch, accepted)
  if ('failure' in reply) return reply
  const { attachId, output, copy, removed } = reply
  // Lief die Session doch schon, startet `claude` stattdessen eine Kopie. Das
  // sagt seine Ausgabe, und die ID danach ist eine andere. Eins davon genügt.
  const copied = () => rejectCopy({ cli, unattended: prompt !== undefined }, attachId, output, removed)
  if (copy) return copied()
  // Der Prozess ist da, nur nicht zugeordnet: Mit einem Auftrag kann er schon arbeiten.
  const unproven = prompt === undefined ? 'cli-failed' : 'unclear-start'
  const unchecked = (message: string) => refused(unproven, `${message}\n${output}`)
  let startedId
  try {
    startedId = await sessionIdOf(attachId)
  } catch (error) {
    return unchecked(messages().failures.resume.listFailed(attachId, String(error)))
  }
  if (!startedId) return unchecked(messages().failures.resume.notListed(attachId))
  if (startedId !== sessionId) return copied()
  // Erst nach der Prüfung auf eine Kopie: Die hat auch eine andere ID.
  holdStarting(attachId, sessionId)
  return {}
}

/** Räumt die Kopie weg und meldet, was aus ihr wurde. Mit einem Auftrag arbeitet eine gebliebene schon: ungewiss. */
async function rejectCopy(
  { cli, unattended }: { cli: Pick<ClaudeCli, 'stop' | 'remove'>; unattended: boolean },
  attachId: AttachId,
  output: string,
  onRemoved?: () => void
): Promise<ResumeClaim> {
  const removed = await cli
    .stop(attachId)
    .then(async ({ exitCode }) => exitCode === 0 && (await cli.remove(attachId)).exitCode === 0)
    .catch(() => false)
  if (removed) onRemoved?.()
  const kind = unattended && !removed ? 'unclear-start' : 'cli-failed'
  return refused(kind, `${messages().failures.resume.copy(attachId, removed)}\n${output}`)
}
