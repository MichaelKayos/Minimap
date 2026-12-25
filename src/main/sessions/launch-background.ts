import type { AbsolutePath, SessionId } from '../../shared/brands'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import type { Failure } from '../../shared/failure'
import type { SessionResult } from '../ports/agent-provider'
import { uncertainLaunch } from '../../shared/sessions/background-writer'
import { launchAttempt, type backgroundWriter } from './background-writer'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import { messages } from '../../shared/i18n/current'
import { timeOperation } from '../../shared/util/timing'
import type { StartPhase } from '../../shared/session-progress'
import type { AttachId, Backgrounded, StartInput } from '../ports/claude-cli'
import type { RunInTerminal, NewSessionDependencies } from './new-session'
import { backgroundedAttachId, commandNames, needsBypassDisclaimer, terminalCall } from '../../shared/claude/claude-cli'

/** Zusätzliche Umgebungsvariablen für `claude`, etwa die des Worktrees. */
type ExtraEnvironment = Readonly<Record<string, string>> | undefined

/** So oft schaut die App nach, ob der Hinweis zu `bypassPermissions` bestätigt ist. */
const BYPASS_POLL_MS = 250

/**
 * Vor einem Start mit `bypassPermissions` im Terminal: `claude --bg` verlangt
 * den bestätigten Hinweis, zeigt ihn aber nie selbst, auch nicht in einem
 * Terminal. Darum fragt die App erst ohne Terminal. Verlangt Claude Code den
 * Hinweis, zeigt es ihn interaktiv im Terminal; sobald der Nutzer bestätigt,
 * beendet die App diesen Prozess, und der Start geht weiter.
 *
 * Gibt die Session zurück, wenn sie schon ohne Terminal startete. `undefined`:
 * Der Start geht im Terminal weiter, etwa weil der Ordner noch bestätigt werden muss.
 */
async function confirmBypassDisclaimer(
  run: RunInTerminal,
  { cli, data }: Pick<NewSessionDependencies, 'cli' | 'data'>,
  input: StartInput,
  cwd: string,
  env: ExtraEnvironment
): Promise<SessionResult<Backgrounded> | undefined> {
  const result = await cli.startInBackground(input, cwd, env)
  if (result.ok || result.failure.kind === 'not-started' || uncertainLaunch(result.failure)) return result
  // Etwas anderes, etwa der Ordner: Der Start im Terminal fragt danach.
  if (result.failure.kind !== 'bypass-disclaimer') return undefined
  const accepted = new AbortController()
  const timer = setInterval(() => {
    if (data.bypassDisclaimerAccepted(input.account)) accepted.abort()
  }, BYPASS_POLL_MS)
  try {
    await run(terminalCall('bypass-disclaimer'), cwd, accepted.signal, env, input.account)
  } finally {
    clearInterval(timer)
  }
  if (!data.bypassDisclaimerAccepted(input.account)) {
    return { ok: false, failure: { kind: 'cli-failed', message: messages().failures.newSession.bypassDeclined } }
  }
  return undefined
}

/**
 * Wie `startInBackground`, aber im Terminal: Rückfragen beantwortet der Nutzer dort. Den Hinweis verlangt der Modus,
 * den das Profil mit den gespeicherten Abweichungen von `claude.terminal` setzt, nicht die Kennung des Profils
 * (cli-aufrufe/31). Die Probe über Pipes nimmt dasselbe Profil mit denselben Abweichungen (Q44), also denselben Modus.
 */
async function runInTerminal(
  run: RunInTerminal,
  dependencies: Pick<NewSessionDependencies, 'cli' | 'data' | 'callOverrides'>,
  input: StartInput,
  cwd: string,
  env: ExtraEnvironment
): Promise<SessionResult<Backgrounded>> {
  if (needsBypassDisclaimer(input.profile, dependencies.callOverrides)) {
    const started = await confirmBypassDisclaimer(run, dependencies, input, cwd, env)
    if (started) return started
  }
  const call = terminalCall(input)
  // Den Startprompt weist nur Überlänge ab (Schutzsatz, cli-aufrufe/20); dann startet nichts.
  if ('reason' in call) return { ok: false, failure: refusalFailure('too-large') }
  const { stdout, exitCode, failure: interrupted } = await run(call, cwd, undefined, env, input.account)
  if (interrupted) return { ok: false, failure: interrupted }
  const attachId = exitCode === 0 ? backgroundedAttachId(stdout, true) : undefined
  if (!attachId) {
    const text = messages().failures.newSession
    const failure: Failure =
      exitCode === 0
        ? { kind: 'unclear-start', message: text.unclear }
        : { kind: 'ended-in-terminal', message: text.endedInTerminal(commandNames.start, exitCode) }
    return { ok: false, failure }
  }
  // Der Start lief am Adapter vorbei; das Konto der Session merkt sich nur so.
  dependencies.cli.noteStarted?.(attachId, input.account)
  return { ok: true, value: { attachId, output: stripVTControlCharacters(stdout) } }
}

export async function launch(
  dependencies: NewSessionDependencies,
  filled: StartInput,
  cwd: AbsolutePath,
  env: ExtraEnvironment,
  {
    progress,
    viaTerminal,
    accepted
  }: {
    progress: (phase: StartPhase) => void
    viaTerminal: RunInTerminal | undefined
    accepted: ReturnType<typeof backgroundWriter>['accepted'] | undefined
  }
): Promise<{ sessionId: SessionId; attachId: AttachId; cwd: AbsolutePath } | { failure: Failure }> {
  const { platform, cli, data, sessionIdOf } = dependencies
  if (dependencies.canLaunch && !(await dependencies.canLaunch()))
    return { failure: { kind: 'gone', message: messages().failures.common.launchDenied } }
  progress('launching')
  const launchedAt = Date.now()
  const reply = await launchAttempt(
    () =>
      timeOperation('sessions:start.cli', () =>
        viaTerminal
          ? runInTerminal(viaTerminal, dependencies, filled, cwd, env)
          : cli.startInBackground(filled, cwd, env)
      ),
    accepted
  )
  if ('failure' in reply) return reply
  const { attachId, output } = reply
  // Die App führt jede Session unter ihrer vollen ID.
  const text = messages().failures.newSession
  progress('discovering')
  if (platform.id === 'win32') {
    const found = await timeOperation('sessions:start.job-state', () =>
      data.startedSessionId(attachId, cwd, launchedAt)
    )
    if (found) return { sessionId: found, attachId, cwd }
  }
  let sessionId
  try {
    sessionId = await timeOperation('sessions:start.identify', () => sessionIdOf(attachId))
  } catch (error) {
    return { failure: { kind: 'cli-failed', message: `${text.listFailed(attachId)}\n${String(error)}` } }
  }
  if (!sessionId) return { failure: { kind: 'cli-failed', message: `${text.notListed(attachId)}\n${output}` } }
  return { sessionId, attachId, cwd }
}
