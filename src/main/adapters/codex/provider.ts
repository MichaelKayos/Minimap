import * as v from 'valibot'
import { quotaReports } from '../provider-quota'
import { reachedLimit } from '../../../shared/accounts/limit'
import { imageNameOf } from '../../../shared/sessions/native-context'
import type { MailToolHandler, NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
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
import { interactionsSupport, reportThreadServer } from './thread-server'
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
  mail?: MailToolHandler
) {
  const { sessionId, cwd, accountId } = input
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
  // Die Operationen beim Start des App Servers: Eine Änderung sieht Codex erst mit einem neuen (agenten-zugriff/27).
  const operations = () => JSON.stringify(backend.operations?.(cwd))
  let served: string | undefined
  // Ob der Thread einen Turn hat: Erst dann führt Codex einen Verlauf, den ein neuer Prozess fortsetzen kann.
  let history = 'threadId' in input
  // Ob noch kein Auftrag an den Thread ging, soweit Minimap weiß: Nur dann darf ein leerer Thread ersetzt werden, und
  // nur in `open` und `ready`, die die neue `threadId` zurückgeben, nie beim Senden.
  let unused = !('threadId' in input) || input.empty === true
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
    closed = server.close().then(() => {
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

  /**
   * Beginnt den Thread oder setzt ihn fort. Einen Thread ohne Turn kennt ein neuer App Server nicht (`missing`);
   * wissen beide Seiten von keinem Verlauf, tritt ein neuer mit denselben Werten an seine Stelle (cli-aufrufe/58).
   */
  async function bindThread(next: Started, policy: ReturnType<typeof threadPolicy>, replace: boolean) {
    const to = (id?: string) => bind(next.rpc, cwd, id, !!supportsMail(), policy)
    const result = await to(threadId)
    if (!replace || !('reason' in result) || result.reason !== 'missing') return result
    history = false
    return to()
  }

  /**
   * Was der Thread über `minimap` meldet, für die Fähigkeit und das Protokoll. Nur ein Server, der die Fähigkeit
   * anbietet, lässt das Öffnen darauf warten: Der Prozess braucht beim Start Sekunden.
   */
  async function confirm({ rpc, interactions, capabilities }: Started, id: string) {
    const { minimap } = rpc
    const seen = minimap && reportThreadServer(rpc, id)
    void seen?.then((state) => {
      if (state === 'missing' && !closed) minimap?.missing?.()
    })
    capabilities.features.interactions = interactionsSupport(
      interactions && !!minimap,
      interactions ? await seen : undefined
    )
  }

  /** Hat der laufende App Server andere Operationen, als die Session jetzt bekäme? */
  const outdated = () => served !== undefined && served !== operations()

  async function connect({ fresh = false, replace = false } = {}) {
    const offeredNow = operations()
    const next = await server.start(fresh)
    current = next
    if ('reason' in next || next.reused) return next
    const policy = threadPolicy(next, threadProfile)
    const result = await bindThread(next, policy, replace)
    if ('reason' in result) {
      void close('connection-lost')
      return result.reason === 'missing' ? { reason: 'failed' as const } : result
    }
    threadId = result.value
    bound = JSON.stringify(policy)
    served = offeredNow
    await confirm(next, threadId)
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
    if (history) return connect({ fresh: true })
    bound = policy
    return next
  }

  async function open(): Promise<NativeReply<NativeSnapshot>> {
    const result = await connect({ replace: unused })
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

  /** Vor der ersten Nachricht: der passende App Server und der Thread, an den sie geht (cli-aufrufe/58). */
  async function ready(): Promise<NativeReply<NativeSnapshot['threadId']>> {
    if (active || busy) return { reason: 'busy' }
    busy = true
    try {
      const result = closed
        ? ({ reason: 'connection-lost' } as const)
        : await connect({ fresh: outdated() && (unused || history), replace: unused })
      if ('reason' in result) return result
      return threadId && !closed ? { value: threadId } : { reason: 'connection-lost' }
    } finally {
      busy = false
    }
  }

  async function send(input: NativeStart): Promise<NativeReply<true>> {
    // Nur mit Verlauf setzt ein neuer App Server den Thread fort; einen leeren ersetzt `ready`.
    const next = await connect({ fresh: history && outdated() })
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
    unused = false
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
    ready,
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

export function createCodex(backend: Backend): NativeAgentProvider & Disposable {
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
  /** Codex nennt im Fehler keine Zeit; die gemeldeten Fenster kennen sie (mehrere-konten/10). */
  const withLimit = (event: NativeEvent): NativeEvent => {
    if (event.kind !== 'failed' || event.reason !== 'rate-limited') return event
    const until = reachedLimit({ windows: reports.read() }, Date.now())?.limit.until
    return until === undefined ? event : { ...event, until }
  }
  async function open(input: NativeOpen | NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    const key = input.sessionId
    if (conversations.has(key)) return { reason: 'busy' }
    const entry = conversation(
      backend,
      input,
      (event) => emit(withLimit(event)),
      () => conversations.delete(key),
      reports.fromCodex,
      handler && invoke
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
      if (!sessionId) return available(backend)
      const value = conversations.get(sessionId)?.capabilities()
      return value ? { value } : { reason: 'connection-lost' }
    },
    async skills(key) {
      return conversations.get(key)?.skills() ?? { reason: 'wrong-session' }
    },
    async ready(key) {
      return conversations.get(key)?.ready() ?? { reason: 'wrong-session' }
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
