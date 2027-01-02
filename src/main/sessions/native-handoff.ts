import { nativeStarts } from './native-starts'
import { nativeName } from '../../shared/sessions/native-name'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import {
  terminalPrompt,
  type HandoffRequest,
  type HandoffDraft,
  type Destination,
  type HandoffInfo
} from '../../shared/sessions/native-handoff'
import type { NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { CheckoutWriter } from '../ports/native-folders'
import { refusalOf } from './native-access'
import type { NativeConversation } from './native-conversation'
import type { NativeEntry } from './native-store'
import type { NativeSessions } from './native-sessions'

export type LaunchHandoff = (
  root: AbsolutePath,
  target: AbsolutePath,
  request: HandoffRequest,
  permitted: () => boolean,
  takeWriter: (direct?: CheckoutWriter) => Disposable,
  recheck: () => Promise<boolean>
) => Promise<NativeReply<SessionId>>
interface Checks {
  permitted: () => boolean
  recheck: () => Promise<boolean>
}
const missing = { reason: 'missing' } as const
const denied = { reason: 'permission-required' } as const
const busy = { reason: 'busy' } as const
const unclear = { reason: 'unclear' } as const

function describe(entry: NativeEntry, id: string): Destination {
  const { sessionId, providerId } = entry.conversation.snapshot
  return {
    id,
    kind: 'native',
    sessionId,
    providerId,
    name: nativeName(entry.title, entry.conversation.history[0]?.prompt) || String(providerId),
    cwd: entry.cwd
  }
}
function linked(entries: NativeEntry[], source: NativeEntry) {
  const result: Destination[] = []
  const id = source.conversation.snapshot.sessionId
  for (const entry of entries) {
    if (entry.parentLink?.sessionId === id && ['fork', 'handoff'].includes(entry.parentLink.kind))
      result.push(describe(entry, entry.parentLink.id))
    if (
      source.parentLink?.sessionId === entry.conversation.snapshot.sessionId &&
      ['fork', 'handoff'].includes(source.parentLink.kind)
    )
      result.push(describe(entry, source.parentLink.id))
  }
  return [...result, ...(source.transfers?.terminals ?? [])]
}

export function createHandoffs(sessions: NativeSessions) {
  const running = new Set<SessionId>()
  function terminalSource(root: AbsolutePath, id: string): NativeReply<Destination> {
    const list = sessions.relations(root)
    if ('reason' in list) return list
    for (const entry of list.value) {
      const link = entry.transfers?.terminals.find((item) => item.sessionId === id)
      if (link) return { value: describe(entry, link.id) }
    }
    return missing
  }
  function info(source: NativeConversation): NativeReply<HandoffInfo> {
    const list = sessions.relations(source.entry.environment)
    if ('reason' in list) return list
    const links = linked(list.value, source.entry)
    const pending = source.entry.transfers?.pending
    const done = pending && links.some((item) => item.id === pending.request.id)
    return { value: { links, ...(pending && !done ? { pending } : {}) } }
  }
  function authorized(entry: NativeEntry, input: HandoffDraft) {
    const { environment, cwd } = entry
    const instanceId = entry.conversation.snapshot.providerId
    return (
      sessions.permits(environment, { instanceId, kind: 'native', preview: true, handoff: true }, cwd) &&
      sessions.permits(
        environment,
        { instanceId: input.providerId, kind: input.kind, preview: input.kind === 'native', handoff: true },
        input.folder.path
      )
    )
  }
  function checks(source: NativeConversation, input: HandoffDraft, alive: () => boolean): Checks {
    const { entry } = source
    const permitted = () =>
      alive() && !source.running() && source.snapshot.sequence === input.sequence && authorized(entry, input)
    async function recheck() {
      if (!permitted()) return false
      const { providerId, accountId } = source.snapshot
      const provider = sessions.providerFor(providerId)
      if (!provider) return false
      const folders = await sessions.folders(entry.environment)
      if ('reason' in folders || !permitted()) return false
      const matches = (path: AbsolutePath, key?: string) =>
        folders.value.some((item) => item.path === path && (key === undefined || item.key === key))
      if (!matches(entry.cwd, entry.folder) || !matches(input.folder.path, input.folder.key)) return false
      const access = await provider.connection()
      return access.state === 'ready' && access.accountId === accountId && permitted()
    }
    return { permitted, recheck }
  }
  async function remember(
    source: NativeConversation,
    input: HandoffDraft,
    alive: () => boolean
  ): Promise<NativeReply<true>> {
    if (running.has(input.sessionId) || source.running() || source.snapshot.sequence !== input.sequence) return busy
    const valid = checks(source, input, alive)
    if (!(await valid.recheck().catch(() => false))) return refusalOf(sessions, source)
    if (running.has(input.sessionId)) return busy
    const previous = source.entry.transfers
    if (previous?.pending?.unclear && previous.pending.request.id === input.id) return unclear
    source.entry.transfers = { pending: { request: input, unclear: false }, terminals: previous?.terminals ?? [] }
    const result = sessions.saveLinks(source.entry)
    if ('reason' in result) source.entry.transfers = previous
    return result
  }
  async function chat(root: AbsolutePath, input: HandoffRequest, checks: Checks): Promise<NativeReply<SessionId>> {
    const provider = sessions.providerFor(input.providerId)
    if (!provider || !input.accountId) return { reason: 'unsupported' }
    const result = await nativeStarts.linked(sessions, root, input.folder.path, input.folder.key, provider, {
      ...checks,
      accountId: input.accountId,
      text: input.text,
      name: input.name,
      references: input.files.map((entry) => ({ kind: 'file', entry })),
      parentLink: { kind: 'handoff', sessionId: input.sessionId, id: input.id }
    })
    return 'reason' in result ? result : { value: result.value.snapshot.sessionId }
  }
  async function dispatch(
    entry: NativeEntry,
    input: HandoffRequest,
    checks: Checks,
    takeWriter: (direct?: CheckoutWriter) => Disposable,
    launch?: LaunchHandoff
  ): Promise<NativeReply<Destination>> {
    const { kind, id, name, providerId, folder } = input
    const root = entry.environment
    if (kind === 'terminal' && (!launch || terminalPrompt(input.text, input.files).length > 30000))
      return { reason: 'unsupported' }
    const previous = entry.transfers
    const { confirmed: _confirmed, accountId: _account, ...request } = input
    // Auch beim Öffnen eines Chats kann die Bestätigung nach der Annahme ausbleiben.
    const stored = { pending: { request, unclear: true }, terminals: previous?.terminals ?? [] }
    entry.transfers = stored
    const saved = sessions.saveLinks(entry)
    if ('reason' in saved) {
      entry.transfers = previous
      return saved
    }
    const target =
      kind === 'native'
        ? await chat(root, input, checks)
        : await launch!(root, folder.path, input, checks.permitted, takeWriter, checks.recheck)
    if ('reason' in target) {
      if (['unclear', 'timeout', 'connection-lost', 'invalid-result', 'storage'].includes(target.reason)) return unclear
      stored.pending.unclear = false
      sessions.saveLinks(entry)
      return target
    }
    const link: Destination = { kind, id, name, providerId, sessionId: target.value, cwd: folder.path }
    const terminals = kind === 'terminal' ? [...stored.terminals, link] : stored.terminals
    entry.transfers = { terminals }
    if ('reason' in sessions.saveLinks(entry) && kind === 'terminal') return unclear
    return { value: link }
  }
  async function send(
    source: NativeConversation,
    input: HandoffRequest,
    alive: () => boolean,
    launch?: LaunchHandoff
  ): Promise<NativeReply<Destination>> {
    const entry = source.entry
    if (running.has(input.sessionId) || source.running() || source.snapshot.sequence !== input.sequence) return busy
    if (!authorized(entry, input)) return denied
    const view = info(source)
    if ('reason' in view) return view
    if (view.value.links.some((link) => link.id === input.id)) return { reason: 'invalid-input' }
    if (view.value.pending?.unclear && view.value.pending.request.id === input.id) return unclear
    const valid = checks(source, input, alive)
    running.add(input.sessionId)
    try {
      const owner: CheckoutWriter = { kind: 'automatic', label: input.name }
      const claim = await sessions.claimFolder(entry.environment, input.folder.key, input.kind === 'terminal', owner)
      if ('reason' in claim) return claim
      let transferred = false
      // Eine direkte PTY darf erst nach ihrem Start eine parallele Freigabe anbieten.
      const takeWriter = (direct?: CheckoutWriter) => {
        transferred = true
        if (direct) Object.assign(owner, direct)
        return claim.value
      }
      try {
        if (claim.value.path !== input.folder.path) return { reason: 'missing-folder' }
        if (!(await valid.recheck())) return denied
        return await dispatch(entry, input, valid, takeWriter, launch)
      } finally {
        if (!transferred) claim.value.dispose()
      }
    } catch {
      return unclear
    } finally {
      running.delete(input.sessionId)
    }
  }
  return { info, terminalSource, send, remember }
}
