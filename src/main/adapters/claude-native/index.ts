import * as v from 'valibot'
import type { SessionId } from '../../../shared/brands'
import { pathPlatformFor } from '../../../shared/path-containment'
import type { NativeEvent, NativeSnapshot } from '../../../shared/sessions/native-session'
import {
  nativeStart,
  type NativeAnswer,
  type NativeOpen,
  type NativeResume,
  type NativeStart,
  type NativeInterrupt
} from '../../../shared/sessions/native-provider'
import { providerId, threadId } from '../../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import type { HostPlatform } from '../../ports/host-platform'
import type { Disposable } from '../../ports/disposable'
import type { CheckoutOwners } from '../../ports/checkout-owners'
import type { InteractionLaunch, PreparedInteractions } from '../../ports/interaction-launch'
import { claudeTurnSettings } from '../claude-provider/turn-settings'
import { sealedReview } from './sealed-review'
import { inspectClaude, probeClaude, type ClaudeRuntime } from './protocol'
import { checkAccess, type Print } from './access'
import { readOutput } from './output'
import { quotaReports } from '../provider-quota'
import { decisions } from './decisions'
import { capabilities, printArgs, promptText } from './request'
import { projectSkills, type SkillFiles } from './project-skills'

const id = v.parse(providerId, 'claude')
type Emit = (event: NativeEvent) => void
type Place = Pick<HostPlatform, 'id' | 'printClaude' | 'claudeDir' | 'managedSettingsDir' | 'shellVariables'>
interface Session {
  skills: ReturnType<typeof projectSkills>
  state: Extract<NativeSnapshot, { phase: 'free' }>
  cwd: string
  emit: Emit
  resume: boolean
  previous: NativeStart['runId'] | undefined
  pending: boolean
  active?: Active | undefined
}
interface Active {
  input: NativeStart
  stop: AbortController
  done: Promise<void>
  answers: ReturnType<typeof decisions>
  /** Der Server `minimap-interactions` für genau diesen Lauf, falls die Umgebung ihn bekommt. */
  interactions: PreparedInteractions | undefined
}
type Result = NativeReply<true>
const ok: Result = { value: true }

function needsApproval(input: NativeStart) {
  return (
    input.config.profile !== 'read-only' || input.config.shell || input.references.some((item) => item.kind === 'skill')
  )
}
/** Profile ohne Einzelfreigabe brauchen den passenden, in `--help` belegten Modus. */
function supportsProfile(runtime: ClaudeRuntime, { profile }: NativeStart['config']) {
  if (profile === 'workspace') return runtime.modes.workspace
  if (profile === 'bypass') return runtime.modes.bypass
  return true
}
function bind(input: NativeOpen | NativeResume, emit: Emit, files?: SkillFiles): Session {
  const { sessionId, accountId, cwd } = input
  const sequence = 'sequence' in input ? input.sequence : 0
  const lastRun = 'lastRun' in input ? input.lastRun : null
  const state = {
    phase: 'free' as const,
    sessionId,
    accountId,
    providerId: id,
    threadId: v.parse(threadId, sessionId),
    sequence,
    lastRun
  }
  return {
    state,
    cwd,
    emit,
    skills: projectSkills(cwd, files),
    resume: lastRun !== null,
    previous: lastRun?.runId,
    pending: false
  }
}

async function run(
  print: Print,
  session: Session,
  active: NonNullable<Session['active']>,
  stdin: string,
  accept: () => void,
  quota: (data: unknown) => void,
  owners?: CheckoutOwners
) {
  const { input, answers, stop, interactions } = active
  const { runId, sessionId, config } = input
  let bound = false
  const send = (text: string) =>
    session.emit({ kind: 'text-delta', text, runId, sessionId, sequence: ++session.state.sequence })
  const output = readOutput(sessionId, send, () => stop.abort(), {
    profile: config.profile,
    shell: config.shell === true,
    interactions: !!interactions,
    initialized() {
      bound = true
      session.resume = true
      session.emit({ kind: 'started', config, runId, sessionId, sequence: ++session.state.sequence })
      accept()
    },
    control(data) {
      if (bound) answers.control(data)
      else stop.abort()
    },
    activity(tool) {
      session.emit({
        kind: 'tool',
        tool: { ...tool, observedAt: Date.now() },
        runId,
        sessionId,
        sequence: ++session.state.sequence
      })
    },
    quota,
    usage(usage) {
      session.emit({ kind: 'context-usage', usage, runId, sessionId, sequence: ++session.state.sequence })
    },
    settled: answers.settled,
    denied: answers.denied,
    result: answers.end
  })
  const args = printArgs(input, session.resume, false, interactions)
  const { accountId, threadId } = session.state
  let denied = false
  const beforeInput = async (pid: number | undefined, exited: Promise<void>) => {
    const lease = await owners?.mark(session.cwd, 'claude', accountId, threadId, pid, exited)
    denied = !lease
    return !!lease
  }
  const result = await print(
    args,
    {
      cwd: config.cwd,
      deadline: Date.now() + 30 * 60 * 1000,
      stdin,
      signal: stop.signal,
      onInput: answers.onInput,
      ...(owners && config.profile !== 'read-only' && { beforeInput })
    },
    output.read
  )
  // Ohne Belegung wurde keine Eingabe zugelassen. Der Auftrag bleibt wiederholbar.
  if (denied) return { kind: 'busy' } as const
  const outcome = output.end(result)
  if (answers.waiting() && outcome.kind === 'completed') return { kind: 'connection-lost' } as const
  return outcome
}

export function nativeClaudeProvider(
  platform: Place,
  policy = claudeTurnSettings(platform),
  files?: SkillFiles,
  owners?: CheckoutOwners,
  interactions?: InteractionLaunch
): NativeAgentProvider & Disposable {
  const print = platform.printClaude?.bind(platform)
  const reports = quotaReports()
  const sessions = new Map<SessionId, Session>()
  const lifetime = new AbortController()
  const signal = lifetime.signal
  const available = () => policy.available()
  const connection = () => checkAccess(print, available, signal)
  const inspectRuntime = () => inspectClaude(print, available, signal)
  async function verify({ accountId, cwd }: NativeOpen): Promise<Result> {
    const auth = await checkAccess(print, available, signal, cwd)
    if (signal.aborted) return { reason: 'unavailable' }
    if (auth.state !== 'ready') return { reason: auth.reason }
    return auth.accountId === accountId ? ok : { reason: 'wrong-account' }
  }
  async function open(input: NativeOpen | NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    const key = input.sessionId
    if ('threadId' in input && String(input.threadId) !== key) return { reason: 'wrong-session' }
    if ('lastRun' in input && input.lastRun?.result.kind === 'unknown') return { reason: 'unclear' }
    if (sessions.has(key)) return { reason: 'busy' }
    const result = await verify(input)
    if ('reason' in result) return result
    if (sessions.has(key)) return { reason: 'busy' }
    const runtime = await inspectRuntime()
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (sessions.has(key) || signal.aborted) return { reason: 'busy' }
    const session = bind(input, emit, files)
    sessions.set(key, session)
    return { value: { ...session.state } }
  }
  function launch(
    print: Print,
    session: Session,
    input: NativeStart,
    stdin: string,
    prepared: PreparedInteractions | undefined
  ): Promise<Result> {
    const { runId, sessionId } = input
    session.previous = runId
    const stop = new AbortController()
    const answers = decisions(
      input,
      (change) => session.emit({ ...change, sessionId, runId, sequence: ++session.state.sequence }),
      () => stop.abort(),
      pathPlatformFor(platform.id)
    )
    let acknowledge!: (result: Result) => void
    const started = new Promise<Result>((resolve) => {
      acknowledge = resolve
    })
    let accepted = false
    const timer = setTimeout(() => stop.abort(), 30000)
    timer.unref()
    const accept = () => {
      clearTimeout(timer)
      accepted = true
      acknowledge(ok)
    }
    // Vor dem ersten Ereignis ist der Schreibplatz reserviert, auch bei synchroner Test-CLI.
    const active: Active = { input, stop, answers, done: Promise.resolve(), interactions: prepared }
    session.active = active
    active.done = Promise.resolve()
      .then(() => run(print, session, active, stdin, accept, reports.fromClaude, owners))
      .catch(() => ({ kind: 'connection-lost' }) as const)
      .then((outcome) => {
        session.active = undefined
        clearTimeout(timer)
        if (outcome.kind === 'busy') return acknowledge({ reason: 'busy' })
        if (!accepted) {
          sessions.delete(sessionId)
          acknowledge({ reason: 'unclear' })
          return
        }
        if (outcome.kind === 'connection-lost' || (outcome.kind === 'failed' && !outcome.reusable))
          sessions.delete(sessionId)
        if (signal.aborted) return
        const sequence = ++session.state.sequence
        if (outcome.kind === 'connection-lost') session.emit({ ...outcome, sessionId, sequence })
        else session.emit({ ...outcome, sessionId, sequence, runId })
      })
      // Endet der Lauf, endet sein Token: Ein späterer Prozess mit derselben Datei ist `unauthorized`.
      .then(
        () => prepared?.release(),
        () => prepared?.release()
      )
    return started
  }
  async function authorize(session: Session, input: NativeStart): Promise<Result & { interactions?: boolean }> {
    const runtime = await probeClaude(print, available, signal)
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (runtime.protocol !== 'approval' && needsApproval(input)) return { reason: 'unsupported' }
    if (!supportsProfile(runtime, input.config)) return { reason: 'unsupported' }
    const verified = await verify({ ...session.state, cwd: input.config.cwd })
    return 'reason' in verified ? verified : { ...verified, interactions: runtime.interactions }
  }
  /** Nur eine aktivierte Umgebung mit passender CLI bekommt den Server; sonst startet der Lauf wie bisher. */
  function prepare(input: NativeStart, supported: boolean | undefined) {
    if (!supported || !interactions) return Promise.resolve(undefined)
    const { runId, sessionId, config } = input
    // Ein Fehler beim Vorbereiten steht schon im Protokoll (`interaction-mcp/launch.ts`).
    return interactions.prepare({ cwd: config.cwd, sessionId, runId: String(runId) })
  }
  async function start(input: NativeStart): Promise<Result> {
    const session = sessions.get(input.sessionId)
    if (!session) return { reason: 'wrong-session' }
    if (session.active || session.pending) return { reason: 'busy' }
    if (session.previous === input.runId) return { reason: 'wrong-run' }
    if (!v.is(nativeStart, input)) return { reason: 'invalid-input' }
    if (session.cwd !== input.config.cwd) return { reason: 'missing-folder' }
    if (!print) return { reason: 'unsupported' }
    session.pending = true
    try {
      const skills = await session.skills.resolve(input.references)
      const stdin = skills && promptText(input, skills)
      if (!stdin) return { reason: 'unsupported' }
      const result = await authorize(session, input)
      if ('reason' in result) return result
      const prepared = await prepare(input, result.interactions)
      if (sessions.get(input.sessionId) !== session || signal.aborted) {
        await prepared?.release()
        return { reason: 'connection-lost' }
      }
      return await launch(print, session, input, stdin, prepared)
    } finally {
      session.pending = false
    }
  }
  async function interrupt({ sessionId, runId }: NativeInterrupt): Promise<Result> {
    const active = sessions.get(sessionId)?.active
    if (!active || active.input.runId !== runId) return { reason: 'wrong-run' }
    active.stop.abort()
    await active.done
    return ok
  }
  async function close(sessionId: SessionId): Promise<Result> {
    const session = sessions.get(sessionId)
    if (!session) return { reason: 'wrong-session' }
    if (session.active) {
      session.active.stop.abort()
      await session.active.done
    }
    if (sessions.get(sessionId) === session) sessions.delete(sessionId)
    return ok
  }
  function dispose() {
    lifetime.abort()
    for (const session of sessions.values()) session.active?.stop.abort()
    sessions.clear()
  }
  return {
    id,
    quota: reports.read,
    inspectRuntime,
    review: sealedReview(print, available, signal),
    connection,
    open,
    resume: open,
    start,
    interrupt,
    close,
    dispose,
    // Die CLI verwaltet allein die Anmeldung. Minimap liest nur den Status.
    signIn: connection,
    cancelSignIn: connection,
    signOut: connection,
    async capabilities() {
      const runtime = await probeClaude(print, available, signal)
      if (runtime.protocol === 'blocked' || !runtime.version) return { reason: runtime.reason ?? 'incompatible' }
      return { value: capabilities(!!files, runtime.version, runtime.protocol === 'approval', runtime.modes) }
    },
    async skills(sessionId) {
      const session = sessions.get(sessionId)
      if (!session) return { reason: 'wrong-session' }
      return session.skills.list()
    },
    async answer(answer: NativeAnswer) {
      const active = sessions.get(answer.sessionId)?.active
      if (!active || active.stop.signal.aborted) return { reason: 'wrong-run' }
      return active.answers.answer(answer)
    }
  }
}
