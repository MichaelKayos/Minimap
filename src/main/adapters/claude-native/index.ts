import { usageEvents } from './usage-events'
import * as v from 'valibot'
import type { SessionId } from '../../../shared/brands'
import { pathPlatformFor } from '../../../shared/path-containment'
import type { NativeEvent, NativeSnapshot } from '../../../shared/sessions/native-session'
import {
  nativeStart,
  type ProviderAnswer,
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
import { claudeTurnSettings } from '../claude-provider/turn-settings'
import { sealedReview } from './sealed-review'
import { inspectClaude, probeClaude, type ClaudeRuntime } from './protocol'
import { checkAccess } from './access'
import { readOutput } from './output'
import { quotaReports } from '../provider-quota'
import { decisions } from './decisions'
import { capabilities, claudeInput, interactionsFeature, printCall, startPrint } from './request'
import { projectSkills, type SkillFiles } from './project-skills'
import type { SessionAgentApi, SessionServerCommand } from '../../../shared/agent-api/session-server'
import type { CliCalls } from '../../ports/agent-cli'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { untilAborted } from '../../../shared/util/until-aborted'
import type { ComposedInput } from '../../../shared/prompts/compose'

type Emit = (event: NativeEvent) => void
type Place = Pick<HostPlatform, 'id' | 'printClaude' | 'claudeDir' | 'managedSettingsDir' | 'shellVariables'> & {
  /** Die Instanz (mehrere-konten/04); ohne sie das erste Konto. */
  instanceId?: string
}
interface Session {
  skills: ReturnType<typeof projectSkills>
  state: Extract<NativeSnapshot, { phase: 'free' }>
  cwd: string
  emit: Emit
  resume: boolean
  previous: NativeStart['runId'] | undefined
  /** Ein Start vor seinem Prozess; das Schließen der Session bricht sein Warten ab. */
  pending?: AbortController | undefined
  /** Das Fehlen von `minimap` im init ist für diese Session schon gemeldet. */
  serverMissingReported?: boolean
  active?: Active | undefined
  /** Der letzte Lauf verlor die Verbindung; die Session wartet auf ihr Schließen und startet nichts mehr. */
  lost?: true
  /** Das Ende des letzten Prozesses; ohne Wert ist es nicht belegt. */
  gone?: Promise<void> | undefined
}
interface Active {
  input: NativeStart
  stop: AbortController
  done: Promise<void>
  answers: ReturnType<typeof decisions>
  /** Der Server `minimap` für diesen Turn (agenten-zugriff/11), wenn die Session ihn bekommt. */
  server?: SessionServerCommand | undefined
  /** Meldet, dass `minimap` im init fehlt (`SessionAgentApi.missing`). */
  missing?: (() => void) | undefined
  /** Die Interaktionsseiten sind für den Ordner an (`SessionAgentApi.interactions`). */
  interactions: boolean
  /** Ob das init sie nannte; nur mit `interactions`. */
  interactionsSeen(outcome: 'connected' | 'missing'): void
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
  if (profile === 'full') return runtime.modes.bypass
  return true
}
type Bound = NativeOpen | NativeResume
function bind(id: NativeSnapshot['providerId'], input: Bound, emit: Emit, files?: SkillFiles): Session {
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
    previous: lastRun?.runId
  }
}

async function run(
  calls: CliCalls,
  session: Session,
  active: NonNullable<Session['active']>,
  stdin: ComposedInput,
  accept: () => void,
  quota: (data: unknown) => void,
  owners?: CheckoutOwners
) {
  const { input, answers, stop } = active
  const { runId, sessionId, config } = input
  let bound = false
  const send = (text: string) =>
    session.emit({ kind: 'text-delta', text, runId, sessionId, sequence: ++session.state.sequence })
  const shell = config.shell === true
  const call = printCall(input, session.resume, false, active.server, stdin)
  const output = readOutput(sessionId, send, () => stop.abort(), {
    profile: config.profile,
    shell,
    // Dieselbe Abbildung, die der Start gleich zusammensetzt (cli-aufrufe/29).
    mapping: calls.profile(call.path, { id: config.profile, shell }),
    agentApi: active.server !== undefined,
    interactions: active.interactions,
    interactionsSeen: (outcome) => active.interactionsSeen(outcome),
    serverMissing() {
      if (session.serverMissingReported) return
      session.serverMissingReported = true
      active.missing?.()
    },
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
    reasoning(text, redacted) {
      const observedAt = Date.now()
      const event = { kind: 'reasoning', text, observedAt, runId, sessionId } as const
      session.emit({ ...event, ...(redacted ? { redacted } : {}), sequence: ++session.state.sequence })
    },
    quota,
    ...usageEvents(session, input),
    settled: answers.settled,
    denied: answers.denied,
    result: answers.end
  })
  const { accountId, threadId } = session.state
  let denied = false
  let exited: Promise<void> | undefined
  // Vor dem Prozess gibt es keinen, der noch schreiben könnte.
  session.gone = Promise.resolve()
  const beforeInput = async (pid: number | undefined, ending: Promise<void>) => {
    exited = ending
    session.gone = ending
    if (!owners || config.profile === 'read-only') return true
    const lease = await owners?.mark(session.cwd, 'claude', accountId, threadId, pid, ending)
    denied = !lease
    return !!lease
  }
  const result = await startPrint(
    calls,
    call,
    {
      cwd: config.cwd,
      agentSession: sessionId,
      deadline: Date.now() + 30 * 60 * 1000,
      signal: stop.signal,
      onInput: answers.onInput,
      beforeInput
    },
    output.read
  )
  session.gone = 'reason' in result && result.reason === 'unclear' ? exited : Promise.resolve()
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
  /** Die Agenten-API für die Turns (agenten-zugriff/11); ohne sie bekommt kein Turn den Server `minimap`. */
  agentApi?: SessionAgentApi,
  /** Der Startdienst (cli-aufrufe/02): Er setzt den Aufruf der Turns und der Prüfung zusammen; ohne ihn keine Turns. */
  calls?: CliCalls,
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/42), etwa der Satz einer Ablehnung; ohne die englischen. */
  texts?: PromptTextOf
): NativeAgentProvider & Disposable {
  // Turns und Proben brauchen die CLI über Pipes und den Startdienst.
  const id = v.parse(providerId, platform.instanceId ?? 'claude')
  const print = calls?.pipes ? calls : undefined
  const turns = print
  const reports = quotaReports()
  const sessions = new Map<SessionId, Session>()
  const lifetime = new AbortController()
  /** Was der letzte Lauf zeigte, der die Interaktionsseiten bekommen sollte. */
  let serverSeen: 'connected' | 'missing' | undefined
  const signal = lifetime.signal
  const available = () => policy.available()
  const connection = () => checkAccess(print, available, signal)
  const inspectRuntime = () => inspectClaude(print, available, signal)
  async function verify({ accountId, cwd }: NativeOpen, within = signal): Promise<Result> {
    const auth = await checkAccess(print, available, within, cwd, { accountId })
    if (signal.aborted) return { reason: 'unavailable' }
    if (within.aborted) return { reason: 'canceled' }
    if (auth.state !== 'ready') return { reason: auth.reason }
    return auth.accountId === accountId ? ok : { reason: 'wrong-account' }
  }
  /** Ob die Session neu gebunden werden darf; eine mit verlorener Verbindung erst nach dem Ende ihres Prozesses. */
  async function free(key: SessionId) {
    const known = sessions.get(key)
    if (!known) return true
    return (
      !!known.lost && !!(await untilAborted(close(key), AbortSignal.timeout(2000), undefined)) && !sessions.has(key)
    )
  }
  async function open(input: Bound, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    const key = input.sessionId
    if ('threadId' in input && String(input.threadId) !== key) return { reason: 'wrong-session' }
    if (!(await free(key))) return { reason: 'busy' }
    const result = await verify(input)
    if ('reason' in result) return result
    if (sessions.has(key)) return { reason: 'busy' }
    const runtime = await inspectRuntime()
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (sessions.has(key) || signal.aborted) return { reason: 'busy' }
    const session = bind(id, input, emit, files)
    sessions.set(key, session)
    return { value: { ...session.state } }
  }
  function launch(calls: CliCalls, session: Session, input: NativeStart, stdin: ComposedInput): Promise<Result> {
    const { runId, sessionId } = input
    session.previous = runId
    const stop = new AbortController()
    const answers = decisions(
      input,
      (change) => session.emit({ ...change, sessionId, runId, sequence: ++session.state.sequence }),
      () => stop.abort(),
      pathPlatformFor(platform.id),
      texts
    )
    let acknowledge!: (result: Result) => void
    const started = new Promise<Result>((resolve) => {
      acknowledge = resolve
    })
    let accepted = false
    const { cwd } = input.config
    const server = agentApi?.enabled(cwd) ? agentApi.server : undefined
    // Mit dem Server startet `claude` erst den MCP-Prozess (das Programm der App), bevor es das init meldet; mit
    // Claude Code 2.1.353 gemessen bis etwa 27 s beim Fortsetzen (Ticket 05). Darum dann mehr Zeit bis zum init.
    const timer = setTimeout(() => stop.abort(), server ? 90000 : 30000)
    timer.unref()
    const accept = () => {
      clearTimeout(timer)
      accepted = true
      acknowledge(ok)
    }
    // Vor dem ersten Ereignis ist der Schreibplatz reserviert, auch bei synchroner Test-CLI.
    const missing = server && agentApi?.missing?.bind(agentApi)
    const active: Active = {
      input,
      stop,
      answers,
      done: Promise.resolve(),
      server,
      missing,
      interactions: agentApi?.interactions?.(cwd) === true,
      interactionsSeen: (outcome) => {
        serverSeen = outcome
      }
    }
    session.active = active
    active.done = Promise.resolve()
      .then(() => run(calls, session, active, stdin, accept, reports.fromClaude, owners))
      .catch(() => ({ kind: 'connection-lost' }) as const)
      .then((outcome) => {
        session.active = undefined
        clearTimeout(timer)
        if (outcome.kind === 'busy') return acknowledge({ reason: 'busy' })
        if (!accepted) {
          session.lost = true
          acknowledge({ reason: 'unclear' })
          return
        }
        if (outcome.kind === 'connection-lost') session.lost = true
        if (outcome.kind === 'failed' && !outcome.reusable) sessions.delete(sessionId)
        if (signal.aborted) return
        const sequence = ++session.state.sequence
        if (outcome.kind === 'connection-lost') session.emit({ ...outcome, sessionId, sequence })
        else session.emit({ ...outcome, sessionId, sequence, runId })
      })
    return started
  }
  async function authorize(session: Session, input: NativeStart, signal: AbortSignal): Promise<Result> {
    const runtime = await probeClaude(print, available, signal)
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (runtime.protocol !== 'approval' && needsApproval(input)) return { reason: 'unsupported' }
    if (!supportsProfile(runtime, input.config)) return { reason: 'unsupported' }
    return verify({ ...session.state, cwd: input.config.cwd }, signal)
  }
  async function start(input: NativeStart): Promise<Result> {
    const session = sessions.get(input.sessionId)
    if (!session || session.lost) return { reason: 'wrong-session' }
    if (session.active || session.pending) return { reason: 'busy' }
    if (session.previous === input.runId) return { reason: 'wrong-run' }
    if (!v.is(nativeStart, input)) return { reason: 'invalid-input' }
    if (session.cwd !== input.config.cwd) return { reason: 'missing-folder' }
    if (!turns) return { reason: 'unsupported' }
    const pending = new AbortController()
    session.pending = pending
    try {
      const skills = await session.skills.resolve(input.references)
      const stdin = skills && claudeInput(input, skills)
      if (!stdin) return { reason: 'unsupported' }
      const result = await authorize(session, input, AbortSignal.any([signal, pending.signal]))
      if ('reason' in result) return result
      if (sessions.get(input.sessionId) !== session || signal.aborted) return { reason: 'connection-lost' }
      return await launch(turns, session, input, stdin)
    } finally {
      session.pending = undefined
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
    session.pending?.abort()
    if (session.active) {
      session.active.stop.abort()
      await session.active.done
    }
    if (session.lost) {
      if (!session.gone) return { reason: 'connection-lost' }
      await session.gone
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
    limit: reports.limit,
    inspectRuntime,
    review: sealedReview(calls, available, signal),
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
      const approval = runtime.protocol === 'approval'
      const feature = interactionsFeature(agentApi?.interactions !== undefined, serverSeen)
      return { value: capabilities(!!files, runtime.version, approval, runtime.modes, feature) }
    },
    projectSkills: (cwd) => projectSkills(cwd, files).list(),
    async skills(sessionId) {
      const session = sessions.get(sessionId)
      if (!session) return { reason: 'wrong-session' }
      return session.skills.list()
    },
    async answer(answer: ProviderAnswer) {
      const active = sessions.get(answer.sessionId)?.active
      if (!active || active.stop.signal.aborted) return { reason: 'wrong-run' }
      return active.answers.answer(answer)
    }
  }
}
