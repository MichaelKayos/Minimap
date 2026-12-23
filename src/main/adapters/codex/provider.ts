import * as v from 'valibot'
import { quotaReports } from '../provider-quota'
import { imageNameOf } from '../../../shared/sessions/native-context'
import type { MailToolHandler, NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import type { InteractionLaunch } from '../../ports/interaction-launch'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'
import { nativeEvent, type NativeEvent, type NativeSnapshot } from '../../../shared/sessions/native-session'
import type {
  NativeCapabilities,
  NativeOpen,
  NativeResume,
  NativeStart
} from '../../../shared/sessions/native-provider'
import { providerId } from '../../../shared/sessions/native-values'
import { listSkills } from './context'
import { createDiscovery } from './discovery'
import type { HistoryQuery, HistoryPage } from '../../../shared/sessions/provider-history'
import { qualified } from './protocol'
import { createTurn } from './turn'
import { codexInteractions } from './interactions'
import { runtime, inspectRuntime, bind, status, available, type Backend } from './runtime'
import { codexThreadPolicy } from '../../../shared/cli-calls/codex'
import type { ProfileId } from '../../../shared/cli-calls/types'

const id = v.parse(providerId, 'codex')
type Emit = (event: NativeEvent) => void
type Conversation = ReturnType<typeof conversation>

/** Ob die Laufzeit Modell, Profil und Aufwand des Turns anbietet. */
function offered(capabilities: NativeCapabilities, { profile, model, effort }: NativeStart['config']) {
  const selected = capabilities.models.find((m) => m.id === model)
  if (!selected || !capabilities.profiles.includes(profile)) return undefined
  return !effort || selected.efforts.includes(effort) ? selected : undefined
}

/** Ob die Laufzeit den Turn nimmt: angebotenes Modell, Skills nur bestätigt, Bilder nur mit einem Modell für Bilder. */
function supports(capabilities: NativeCapabilities, { config, references }: NativeStart): boolean {
  if (capabilities.features.skills !== 'confirmed' && references.some((item) => item.kind === 'skill')) return false
  const selected = offered(capabilities, config)
  return !!selected && (selected.images || !references.some((ref) => imageNameOf(ref) !== undefined))
}

function conversation(
  backend: Backend,
  input: NativeOpen | NativeResume,
  emit: Emit,
  remove: () => void,
  quota: (data: unknown) => void,
  mail?: MailToolHandler,
  interactions?: InteractionLaunch
) {
  const { sessionId, cwd, accountId } = input
  // Der Server `minimap-interactions` je App-Server-Instanz (agent-driven-interactions/41).
  const tools = codexInteractions(interactions, cwd, sessionId)
  let sequence = 'sequence' in input ? input.sequence : 0
  let threadId = 'threadId' in input ? input.threadId : undefined
  let active: ReturnType<typeof createTurn> | undefined
  let known = new Map<string, string>()
  let current: Awaited<ReturnType<typeof server.start>> | undefined
  let busy = false
  let closed: Promise<void> | undefined
  // Das Profil, dessen Werte der Thread trägt (Q43): vor dem ersten Turn das Leseprofil; `bound` die gesendeten Werte.
  let threadProfile: ProfileId = 'read-only'
  let bound: string | undefined
  // Ob der Thread einen Turn hat: Erst dann führt Codex einen Verlauf, den ein neuer Prozess fortsetzen kann.
  let history = 'threadId' in input
  const server = runtime(
    backend,
    accountId,
    (message) => {
      if (!message) void close('connection-lost')
      else if (message.method === 'account/rateLimits/updated' && message.id === undefined) quota(message.params)
      else return active?.receive(message)
    },
    !!mail,
    { cwd, sessionId }
  )
  const supportsMail = () =>
    !!mail && !closed && current && !('reason' in current) && current.capabilities.version === qualified

  function close(kind: 'closed' | 'connection-lost') {
    if (closed) return closed
    closed = Promise.all([server.close(), tools.release()]).then(() => {
      remove()
      if (threadId && kind === 'closed') emit({ kind, sessionId, sequence: ++sequence })
    })
    if (threadId && kind === 'connection-lost') emit({ kind, sessionId, sequence: ++sequence })
    return closed
  }

  type Started = Exclude<Awaited<ReturnType<typeof server.start>>, { reason: unknown }>
  /** Die Werte des Threads für ein Profil; mit Shell, wenn die Laufzeit Freigaben anbietet (wie der Turn). */
  const threadPolicy = (instance: Started, profile: ProfileId) =>
    codexThreadPolicy(profile, instance.capabilities.profiles.includes('approval'))

  async function connect(fresh = false) {
    const next = await server.start(fresh)
    current = next
    if ('reason' in next || next.reused) return next
    const policy = threadPolicy(next, threadProfile)
    const result = await bind(next.rpc, cwd, threadId, !!supportsMail(), policy, () => tools.config(next.interactions))
    if ('reason' in result) {
      void close('connection-lost')
      return result
    }
    threadId = result.value
    bound = JSON.stringify(policy)
    await tools.confirm(next.rpc, threadId)
    next.capabilities.features.interactions = tools.support(next.interactions)
    return next
  }

  /**
   * Der Thread folgt dem Profil des Turns (Q43): Andere Werte setzen denselben Thread in einem neuen Prozess fort,
   * denn ein zweites Fortsetzen im laufenden fände den eigenen Anspruch auf den Thread belegt. Ein Thread ohne Turn
   * hat noch keinen Verlauf, den Codex fortsetzen könnte („no rollout found“, gemessen mit 0.175.0): Sein erster Turn
   * läuft im laufenden Prozess, Sandbox und Freigaben des Profils trägt `turn/start`.
   */
  async function follow(next: Started, profile: ProfileId) {
    const policy = JSON.stringify(threadPolicy(next, profile))
    if (policy === bound) return next
    threadProfile = profile
    if (history) return connect(true)
    bound = policy
    return next
  }

  async function open(): Promise<NativeReply<NativeSnapshot>> {
    const result = await connect()
    if ('reason' in result) return result
    if (!threadId || closed) return { reason: 'connection-lost' }
    return {
      value: {
        phase: 'free',
        sessionId,
        providerId: id,
        accountId,
        threadId,
        sequence,
        lastRun: 'lastRun' in input ? input.lastRun : null
      }
    }
  }

  async function send(input: NativeStart): Promise<NativeReply<true>> {
    const next = await connect()
    if ('reason' in next) return next
    if (!threadId || closed) return { reason: 'connection-lost' }
    if (!supports(next.capabilities, input)) return { reason: 'unsupported' }
    return run(input, await follow(next, input.config.profile))
  }

  async function run(input: NativeStart, next: Awaited<ReturnType<typeof connect>>): Promise<NativeReply<true>> {
    if ('reason' in next) return next
    if (!threadId || closed) return { reason: 'connection-lost' }
    const turn = createTurn(
      input,
      next.rpc,
      threadId,
      known,
      next.capabilities.profiles.includes('approval'),
      (body) => {
        if (closed || turn !== active) return
        const event = v.safeParse(nativeEvent, { ...body, sessionId, sequence: sequence + 1, runId: input.runId })
        if (!event.success) {
          void close('connection-lost')
          return
        }
        sequence++
        emit(event.output)
      },
      () => {
        active = undefined
      },
      supportsMail() ? mail : undefined
    )
    active = turn
    const result = await turn.start()
    if ('reason' in result) active = undefined
    else history = true
    return result
  }

  async function start(request: NativeStart): Promise<NativeReply<true>> {
    if (closed) return { reason: 'connection-lost' }
    if (active || busy) return { reason: 'busy' }
    if (request.config.cwd !== cwd) return { reason: 'missing-folder' }

    busy = true
    try {
      return await send(request)
    } finally {
      busy = false
    }
  }
  async function skills(): Promise<NativeReply<string[]>> {
    if (!current || 'reason' in current || current.capabilities.features.skills !== 'confirmed')
      return { reason: 'unsupported' }
    const result = await listSkills(current.rpc, cwd)
    if ('reason' in result) return result
    known = result.value
    return { value: Array.from(known.keys()).sort() }
  }
  async function steer(run: string, text: string): Promise<NativeReply<true>> {
    if (!active || active.runId !== run) return { reason: 'wrong-run' }
    if (!current || 'reason' in current || current.capabilities.features.steer !== 'confirmed')
      return { reason: 'unsupported' }
    return active.steer(text)
  }
  let reading = false
  let browse: ReturnType<typeof createDiscovery> | undefined
  let connection: typeof current
  async function discover(query: HistoryQuery, known: ReadonlySet<string>): Promise<NativeReply<HistoryPage>> {
    const source = current
    const check = backend.isolatedProfile
    if (!source || 'reason' in source || closed) return { reason: 'connection-lost' }
    if (!check || source.capabilities.version !== qualified) return { reason: 'unsupported' }
    if (active || busy || reading) return { reason: 'busy' }
    const allowed = async () =>
      !backend.access.signingIn() &&
      (await check(accountId, source.token)) &&
      current === source &&
      !closed &&
      !busy &&
      !active
    if (connection !== source) {
      connection = source
      browse = createDiscovery(cwd, async (method, params) => {
        if (!(await allowed())) return { reason: 'wrong-account' }
        const result = await source.rpc.inspect(method, params)
        if ('value' in result && JSON.stringify(result.value)?.includes(source.token))
          return { reason: 'invalid-result' }
        return result
      })
    }
    if (!browse) return { reason: 'connection-lost' }
    reading = true
    try {
      const result = await browse(query, known)
      return (await allowed()) ? result : { reason: 'wrong-account' }
    } finally {
      reading = false
    }
  }
  const capabilities = () => (current && !('reason' in current) ? current.capabilities : undefined)
  return {
    start,
    open,
    close,
    skills,
    discover,
    steer,
    capabilities,
    supportsMail,
    turn: (runId: string) => (active?.runId === runId ? active : undefined)
  }
}

/**
 * `interactions`: die Vorbereitung für `minimap-interactions` (agent-driven-interactions/41); wirksam nur mit einem
 * Server, der die Fähigkeit anbietet (`Backend.server().interactions`).
 */
export function createCodex(backend: Backend, interactions?: InteractionLaunch): NativeAgentProvider & Disposable {
  const conversations = new Map<SessionId, Conversation>()
  const reports = quotaReports()
  let handler: MailToolHandler | undefined
  const invoke: MailToolHandler = async (input) => (handler ? handler(input) : { reason: 'permission-required' })
  let login = 0
  function cancel() {
    login++
    backend.access.cancel()
  }
  function disconnect() {
    cancel()
    reports.clear()
    for (const entry of conversations.values()) void entry.close('closed')
  }
  async function open(input: NativeOpen | NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    const key = input.sessionId
    if (conversations.has(key)) return { reason: 'busy' }
    const entry = conversation(
      backend,
      input,
      emit,
      () => conversations.delete(key),
      reports.fromCodex,
      handler && invoke,
      interactions
    )
    conversations.set(key, entry)
    const result = await entry.open()
    if ('reason' in result) void entry.close('closed')
    return result
  }
  return {
    id,
    open,
    supportsMail: (key) => !!handler && !!conversations.get(key)?.supportsMail(),
    bindMail(next) {
      handler = next
      return {
        dispose() {
          if (handler === next) handler = undefined
        }
      }
    },
    resume: open,
    async discover(key, query, known) {
      return conversations.get(key)?.discover(query, known) ?? { reason: 'connection-lost' }
    },
    quota: reports.read,
    dispose: disconnect,
    inspectRuntime: () => inspectRuntime(backend),
    connection: () => status(backend),
    signIn: () => {
      const current = login
      return status(backend, () => current === login)
    },
    async cancelSignIn() {
      cancel()
      return { state: 'sign-in-required', subscription: false, reason: 'canceled' }
    },
    async signOut() {
      disconnect()
      const result = await backend.access.signOut()
      return {
        state: 'sign-in-required',
        subscription: false,
        reason: 'reason' in result ? result.reason : 'signed-out'
      }
    },
    capabilities: async (sessionId) => {
      if (!sessionId) {
        const read = await available(backend)
        if ('value' in read && !interactions) read.value.features.interactions = 'unsupported'
        return read
      }
      const value = conversations.get(sessionId)?.capabilities()
      return value ? { value } : { reason: 'connection-lost' }
    },
    async skills(key) {
      return conversations.get(key)?.skills() ?? { reason: 'wrong-session' }
    },
    async start(input) {
      return conversations.get(input.sessionId)?.start(input) ?? { reason: 'wrong-session' }
    },
    async steer(input) {
      return conversations.get(input.sessionId)?.steer(input.runId, input.text) ?? { reason: 'wrong-run' }
    },
    async interrupt(input) {
      return conversations.get(input.sessionId)?.turn(input.runId)?.interrupt() ?? { reason: 'wrong-run' }
    },
    async answer(input) {
      return conversations.get(input.sessionId)?.turn(input.runId)?.answer(input) ?? { reason: 'wrong-run' }
    },
    async close(key) {
      const entry = conversations.get(key)
      if (!entry) return { reason: 'wrong-session' }
      await entry.close('closed')
      return { value: true }
    }
  }
}
