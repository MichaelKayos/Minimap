import { startNative } from './start-native'
import type { ContextGate } from '../../work-contexts'
import type { RemoteAction, RemoteSettings } from '../../../shared/remote'
import type { RemoteChat, RemoteControl, RemoteRow, RemoteShare, RemoteView } from '../../ports/remote-control'
import type { NativeSessions, Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'
import type { OpenEnvironment, WindowRegistry } from '../../ports/window-registry'
import type { Session } from '../../../shared/session'
import { sessionRank } from '../../../shared/session'
import { nativeStatus } from '../../../shared/sessions/native-session'
import { isUnattended } from '../../../shared/sessions/native-values'
import { terminalAccess } from './remote-terminal'

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
export interface RemoteSources {
  host?: RemoteControl | undefined
  profile: string
  registry: Pick<WindowRegistry, 'environmentPages'>
  permitted(root: string, cwd: string, model?: string): boolean
  list: Partial<Pick<Sessions, 'onListed'>> &
    Pick<Sessions, 'sessionInEnvironment' | 'listedNow' | 'environmentList' | 'listedAfresh'>
  terminals: Partial<Pick<Terminals, 'observeOutput'>> &
    Pick<Terminals, 'terminalForInput' | 'terminalOwner' | 'beginPrompt' | 'endPrompt' | 'isChanging'>
}
interface Target {
  environment: OpenEnvironment
  session: Session
}

async function optionsFor(item: Item, sessions: NativeSessions) {
  const state = item.snapshot
  const config = state.phase === 'active' ? state.config : state.lastRun?.config
  if (config) {
    if (isUnattended(config.profile)) {
      if (state.phase === 'active') return
      return { model: config.model, effort: config.effort, profile: 'read-only' as const }
    }
    const { model, effort, profile } = config
    return { model, effort, profile }
  }
  return initialOptions(item, sessions)
}
async function initialOptions(item: Item, sessions: NativeSessions) {
  const state = item.snapshot
  const root = item.entry.environment
  const provider = sessions.providerFor(state.providerId)
  if (!provider || !sessions.canProbe(root, state.providerId)) return
  const reply = await provider.capabilities()
  if ('reason' in reply) return
  const permitted = sessions.permittedOptions(root, state.providerId, reply.value)
  const model = permitted.models[0]
  if (!model || !permitted.profiles.includes('read-only')) return
  return { model: model.id, effort: null, profile: 'read-only' as const }
}

function history(item: Item) {
  const turns: RemoteView['turns'] = []
  for (const turn of item.entry.conversation.history.slice(-12)) {
    let row = { prompt: turn.prompt.slice(-4000), answer: '' }
    turns.push(row)
    for (const event of turn.events) {
      if (event.kind === 'text-delta') row.answer = (row.answer + event.text).slice(-16000)
      if (event.kind === 'steered') {
        row = { prompt: event.text.slice(-4000), answer: '' }
        turns.push(row)
      }
    }
  }
  return turns.slice(-12)
}

/** Laufende Textausgabe entwertet eine Nachricht nicht. Ein neuer Lauf oder eine Rückfrage schon. */
function messageVersion(item: Item) {
  const state = item.snapshot
  if (state.phase !== 'active') return state.sequence
  const turn = item.entry.conversation.history.at(-1)
  return (
    turn?.events.findLast(
      (event) =>
        event.kind === 'started' || event.kind === 'steered' || event.kind === 'resolved' || event.kind === 'requested'
    )?.sequence ?? state.sequence
  )
}

function pendingRequests(state: Extract<Item['snapshot'], { phase: 'active' }>) {
  return state.pending.map((request) => ({
    ...request,
    runId: state.runId,
    canApprove:
      state.config.profile === 'approval' &&
      (request.kind === 'file' ||
        request.kind === 'tool' ||
        (request.kind === 'command' && state.config.shell === true))
  }))
}

function nativeAccess(sessions: NativeSessions, item: Item, current: () => boolean, gate?: ContextGate) {
  const status = () => nativeStatus(item.snapshot)
  const writable = () =>
    status() === 'free' ||
    (status() === 'running' &&
      item.snapshot.phase === 'active' &&
      !item.snapshot.control &&
      !!sessions.providerFor(item.snapshot.providerId)?.steer)
  return {
    async read(): Promise<RemoteView | undefined> {
      const before = messageVersion(item)
      const options = await optionsFor(item, sessions)
      if (!current()) return
      return {
        sequence: before,
        ...(item.snapshot.phase === 'active' && !item.snapshot.control && { requests: pendingRequests(item.snapshot) }),
        status: status(),
        turns: history(item),
        writable: !!options && writable() && before === messageVersion(item)
      }
    },
    async act(input: RemoteAction) {
      const state = item.snapshot
      if (
        !('runId' in input) ||
        !current() ||
        state.phase !== 'active' ||
        state.runId !== input.runId ||
        messageVersion(item) !== input.sequence
      )
        return false
      const request = state.pending.find(
        (value) => value.requestId === input.requestId && value.actionId === input.actionId
      )
      if (!request) return false
      const { subject, actionId, requestId } = request
      const target = { sessionId: state.sessionId, runId: state.runId, subject, actionId, requestId }
      const answer = await item.answer(
        input.decision === 'reply'
          ? { ...target, decision: input.decision, text: input.text }
          : { ...target, decision: input.decision },
        current
      )
      return 'value' in answer
    },
    async send(prompt: string, sequence: number) {
      const state = item.snapshot
      if (!current() || !writable() || messageVersion(item) !== sequence) return false
      const options = await optionsFor(item, sessions)
      const valid = () => current() && messageVersion(item) === sequence && writable()
      if (!options || !valid()) return false
      const result =
        state.phase === 'active'
          ? await item.steer({ sessionId: state.sessionId, runId: state.runId, text: prompt })
          : await startNative(
              item,
              {
                sessionId: state.sessionId,
                commandId: crypto.randomUUID(),
                expectedSequence: sequence,
                options,
                prompt,
                references: []
              },
              gate,
              valid,
              valid
            )
      return 'value' in result
    }
  }
}

function directory(
  sessions: NativeSessions,
  sources: RemoteSources,
  current: () => boolean,
  gate?: ContextGate
): RemoteChat {
  const targets = new Map<string, Target>()
  const keys = new Map<string, string>()
  const open = () => sources.registry.environmentPages().filter(({ page }) => !page.isClosed())
  const terminal = terminalAccess(sources)
  function live(environment: OpenEnvironment) {
    return current() && open().some((row) => row.environment.path === environment.path)
  }
  function visible(session: Session) {
    return (
      !session.archived &&
      session.status !== 'ended' &&
      session.location !== 'nowhere' &&
      !session.worktreeRemoved &&
      !!(session.status || session.location)
    )
  }
  function append(session: Session, environment: OpenEnvironment, rows: RemoteRow[], seen: Set<string>) {
    if (!visible(session)) return
    const { path: root } = environment
    const kind = session.kind ?? 'terminal'
    const identity = JSON.stringify([root, kind, session.id])
    if (seen.has(identity)) return
    seen.add(identity)
    const id = keys.get(identity) ?? crypto.randomUUID()
    keys.set(identity, id)
    targets.set(id, { environment, session })
    rows.push({
      id,
      kind,
      project: environment.name,
      provider: session.providerId ?? 'Claude',
      status: session.status ?? 'running',
      title: session.title || session.lastMessage?.slice(0, 100) || session.id.slice(0, 8)
    })
  }
  async function list() {
    const roots = new Map(open().map(({ environment }) => [environment.path, environment]))
    const rows: RemoteRow[] = []
    const seen = new Set<string>()
    for (const environment of roots.values()) {
      const root = environment.path
      const other = await sources.list.environmentList(root).catch(() => undefined)
      if (!live(environment)) continue
      for (const session of [...sessions.overview.list(root).sessions, ...(other?.sessions ?? [])]) {
        append(session, environment, rows, seen)
      }
    }
    for (const [identity, id] of keys)
      if (!seen.has(identity)) {
        keys.delete(identity)
        targets.delete(id)
      }
    return rows.sort((a, b) => sessionRank[a.status] - sessionRank[b.status])
  }
  function select(id: string, authorized = () => true) {
    const target = targets.get(id)
    if (!target || !live(target.environment)) return
    const { session, environment } = target
    const valid = () => authorized() && live(environment) && targets.get(id)?.session.id === session.id
    if (session.kind !== 'native') return terminal(session, environment, valid)
    const find = () => sessions.find(environment.path, session.id)
    const found = find()
    if ('reason' in found || found.value.snapshot.phase === 'ended') return
    return nativeAccess(
      sessions,
      found.value,
      () => {
        if (!valid()) return false
        const latest = find()
        return 'value' in latest && latest.value === found.value && latest.value.snapshot.phase !== 'ended'
      },
      gate
    )
  }
  return {
    id: 'minimap-app:' + sources.profile,
    current,
    list,
    async read(id) {
      return select(id)?.read()
    },
    watch(id, changed) {
      const target = targets.get(id)
      if (target && live(target.environment)) {
        if (target.session.kind === 'native') {
          const found = sessions.find(target.environment.path, target.session.id)
          if ('value' in found) return found.value.subscribe(changed, changed)
        } else {
          const listener = sources.terminals.observeOutput?.(target.session.id, changed)
          if (listener) return listener
        }
      }
      const native = sessions.overview.onChanged(changed)
      const other = sources.list.onListed?.(changed)
      return {
        dispose() {
          native.dispose()
          other?.dispose()
        }
      }
    },
    async act(input, authorized) {
      return select(input.id, authorized)?.act(input) ?? false
    },
    async send(id, prompt, sequence, authorized) {
      return select(id, authorized)?.send(prompt, sequence) ?? false
    }
  }
}

export function remoteShares(
  host: RemoteControl | undefined,
  sessions: NativeSessions,
  sources?: RemoteSources,
  gate?: ContextGate
) {
  let slot: { share?: RemoteShare } | undefined
  function stop() {
    const previous = slot
    slot = undefined
    previous?.share?.dispose()
  }
  function inspect() {
    const share = slot?.share
    return share
      ? {
          url: share.url,
          code: share.code,
          remembered: share.remembered(),
          ...(share.details && { details: share.details() })
        }
      : ({ reason: 'off' } as const)
  }
  async function manage({ device, invite, control }: Pick<RemoteSettings, 'device' | 'invite' | 'control'>) {
    const share = slot?.share
    if (!share) return { reason: 'off' } as const
    if (device) await share.manage?.(device, control)
    if (invite) share.invite?.()
    return inspect()
  }
  async function change({ enabled, forget, inspect: query, invite, device, control }: RemoteSettings) {
    if (query) return inspect()
    if (device || invite) return manage({ device, invite, control })
    if (!enabled) {
      const old = slot?.share
      stop()
      if (forget) await old?.forget()
      return { reason: 'off' } as const
    }
    return start()
  }
  async function start() {
    if (slot) return inspect()
    if (!host || !sources) return { reason: 'unavailable' } as const
    const owner: { share?: RemoteShare } = {}
    slot = owner
    const current = () => slot === owner
    const result = await host(directory(sessions, sources, current, gate))
    if ('reason' in result) {
      if (current()) stop()
      return result
    }
    if (!current()) {
      result.dispose()
      return { reason: 'off' } as const
    }
    owner.share = result
    return inspect()
  }
  return { change, dispose: stop }
}
