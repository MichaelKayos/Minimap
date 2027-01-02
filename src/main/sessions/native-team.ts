import { nativeStarts } from './native-starts'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { MAX_PROMPT } from '../../shared/contract/values'
import type { ChangeQuery } from '../../shared/sessions/native-changes'
import { teamPrompt, type TeamEvidence, type TeamLaunch, type TeamState } from '../../shared/sessions/native-team'
import type { NativeReply } from '../ports/native-agent-provider'
import { isUnattended } from '../../shared/sessions/native-values'
import { refusalOf } from './native-access'
import type { NativeConversation } from './native-conversation'
import type { NativeSessions } from './native-sessions'
import { member, collectEvidence } from './team-evidence'

const denied = { reason: 'permission-required' } as const
const invalid = { reason: 'invalid-input' } as const
const busy = { reason: 'busy' } as const
type Owner = (id: SessionId) => boolean
function validSelection(input: TeamLaunch) {
  const { options, evidence, kind } = input
  if (isUnattended(options.profile) || (options.shell && options.profile !== 'approval')) return false
  if (kind === 'task') return !evidence
  return options.profile === 'read-only' && evidence?.query.sessionId === input.sessionId && !evidence.query.since
}
function ordered(keys: string[], items: TeamEvidence['items']) {
  if (new Set(keys).size !== keys.length) return
  const selected: TeamEvidence['items'] = []
  for (const key of keys) {
    const found = items.find((item) => item.key === key)
    if (!found) return
    selected.push(found)
  }
  return selected
}
export function createNativeTeam(sessions: NativeSessions) {
  const pending = new Set<string>()
  function allowed(source: NativeConversation) {
    const { environment, cwd } = source.entry
    return sessions.permits(
      environment,
      { instanceId: source.snapshot.providerId, kind: 'native', preview: true, handoff: true },
      cwd
    )
  }
  function state(source: NativeConversation): NativeReply<TeamState> {
    if (source.entry.teamUnreadable) return { reason: 'storage' }
    const all = sessions.relations(source.entry.environment)
    if ('reason' in all) return all
    const members: TeamState['members'] = []
    for (const entry of all.value) {
      if (entry.parentLink?.sessionId !== source.snapshot.sessionId) continue
      const item = member(entry, source.entry.failedTeam)
      if (item) members.push(item)
    }
    for (const failed of source.entry.failedTeam ?? [])
      if (!members.some((row) => row.id === failed.id)) members.push(failed)
    const link = source.entry.parentLink
    return { value: { members, ...(link ? { parent: link.sessionId } : {}) } }
  }
  async function evidence(source: NativeConversation, query: ChangeQuery): Promise<NativeReply<TeamEvidence>> {
    if (query.since || source.snapshot.sessionId !== query.sessionId) return invalid
    if (!allowed(source)) return refusalOf(sessions, source)
    if (source.running()) return busy
    const version = source.snapshot.sequence
    const data = await source.changes(query)
    if ('reason' in data) return data
    if (!allowed(source) || source.snapshot.sequence !== version || source.running()) return denied
    return { value: collectEvidence(source.entry, query, data.value.files, data.value.partial) }
  }
  async function prompt(source: NativeConversation, input: TeamLaunch) {
    if (!input.evidence) return input.goal
    const data = await evidence(source, input.evidence.query)
    if ('reason' in data) return
    const selected = ordered(input.evidence.keys, data.value.items)
    if (!selected) return
    const text = teamPrompt(input.goal, selected)
    if (text.length <= MAX_PROMPT) return text
  }
  async function sameAccount(source: NativeConversation) {
    const provider = sessions.providerFor(source.snapshot.providerId)
    const connection = await provider?.connection()
    return connection?.state === 'ready' && connection.accountId === source.snapshot.accountId
  }
  function targetAllowed(source: NativeConversation, input: TeamLaunch, cwd: AbsolutePath) {
    const use = {
      instanceId: input.providerId,
      kind: 'native' as const,
      handoff: true,
      profile: input.options.profile,
      model: input.options.model
    }
    return allowed(source) && sessions.permits(source.entry.environment, use, cwd)
  }
  /** Warum `targetAllowed` ablehnt: das Konto des Absenders oder des neuen Chats, sonst das Recht. */
  function refused(source: NativeConversation, input: TeamLaunch, cwd: AbsolutePath) {
    const target = { entry: { environment: source.entry.environment, cwd }, snapshot: input }
    return refusalOf(sessions, source, target)
  }
  async function dispatch(
    source: NativeConversation,
    child: NativeConversation,
    input: TeamLaunch,
    text: string,
    alive: Owner
  ): Promise<NativeReply<SessionId>> {
    const { sessionId } = child.snapshot
    async function current() {
      if (!(await sameAccount(source)) || (await prompt(source, input)) !== text) return false
      return alive(input.sessionId) && alive(sessionId) && targetAllowed(source, input, child.entry.cwd)
    }
    const result = await nativeStarts.submit(
      child,
      { sessionId, commandId: input.id, prompt: text, references: [], options: input.options },
      current
    )
    if ('reason' in result) {
      if (child.entry.parentLink) child.entry.parentLink.failure = result.reason
      const failure = member(child.entry)
      if (failure && result.reason !== 'unclear' && !child.entry.conversation.history.length) {
        const record = { ...failure, unstarted: true as const }
        source.entry.failedTeam = [...(source.entry.failedTeam ?? []), record]
        if ('value' in sessions.saveLinks(source.entry) && (await nativeStarts.discard(sessions, child))) return result
        source.entry.failedTeam = source.entry.failedTeam.filter((item) => item !== record)
        sessions.saveLinks(source.entry)
      }
      sessions.saveLinks(child.entry)
      return result
    }
    return { value: sessionId }
  }
  async function start(source: NativeConversation, input: TeamLaunch, alive: Owner): Promise<NativeReply<SessionId>> {
    const root = source.entry.environment
    const provider = sessions.providerFor(input.providerId)
    if (!provider) return denied
    if (!allowed(source)) return refusalOf(sessions, source)
    const lease = await sessions.claimFolder(root, input.folder, false)
    if ('reason' in lease) return lease
    try {
      const { path, key } = lease.value
      if (!targetAllowed(source, input, path)) return refused(source, input, path)
      if (!(await sameAccount(source))) return { reason: 'wrong-account' }
      const text = await prompt(source, input)
      if (!text) return invalid
      if (!alive(input.sessionId) || !targetAllowed(source, input, path)) return refused(source, input, path)
      const reply = await nativeStarts.linked(sessions, root, path, key, provider, {
        accountId: input.accountId,
        text: '',
        name: input.goal.slice(0, 100),
        permitted: () => alive(input.sessionId) && targetAllowed(source, input, path),
        parentLink: { kind: input.kind, id: input.id, sessionId: input.sessionId }
      })
      if ('reason' in reply) return reply
      const child = sessions.find(root, reply.value.snapshot.sessionId)
      if ('reason' in child) return child
      return await dispatch(source, child.value, input, text, alive)
    } finally {
      lease.value.dispose()
    }
  }
  async function launch(source: NativeConversation, input: TeamLaunch, alive: Owner): Promise<NativeReply<SessionId>> {
    if (!input.confirmed || source.snapshot.sessionId !== input.sessionId || !validSelection(input)) return invalid
    const key = JSON.stringify([input.sessionId, input.id])
    if (!alive(input.sessionId) || pending.has(key)) return busy
    const links = state(source)
    if ('reason' in links) return links
    const existing = links.value.members.find((item) => item.id === input.id)
    if (existing?.failure) return { reason: existing.failure }
    if (existing) return { value: existing.sessionId }
    pending.add(key)
    try {
      return await start(source, input, alive)
    } catch {
      return { reason: 'unclear' }
    } finally {
      pending.delete(key)
    }
  }
  return { state, launch, evidence }
}
