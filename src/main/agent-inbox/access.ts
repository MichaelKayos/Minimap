import { createRoleAuthority } from './role-authority'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import {
  accessDecisionSchema,
  registrationSchema,
  type InboxAccessDecision,
  type InboxAccessResult,
  type InboxGrant,
  type InboxRight,
  type InboxScope
} from '../../shared/agent-inbox/access'
import { recordSchema, type storeSchema, type InboxProfile } from '../ports/inbox-profile'
import type { InboxCoordinator } from './coordinator'
import type { AbsolutePath } from '../../shared/brands'

// Diese Angaben stammen ausschließlich aus der bestätigten Verbindung des Koordinators.
export interface InboxChannel {
  inboxId: string
  connectionId: string
  principalId?: string
  client: string
  scope: readonly InboxRight[]
  registration?: { key: string; digest: string }
}

// Schnittmenge der aktuell gültigen Vorgaben aus Umgebung, Profil und Ausführung.
export interface InboxRules {
  provider: string
  role: string
  rights: readonly InboxRight[]
  targets: readonly string[]
}

type State = v.InferOutput<typeof storeSchema>
type RecordEntry = v.InferOutput<typeof recordSchema>
type GrantResult = { value: InboxGrant } | Extract<InboxAccessResult, { reason: string }>
const unavailable = { reason: 'unavailable' } as const
const unauthorized = { reason: 'unauthorized' } as const
const invalid = { reason: 'invalid_input' } as const

function stored(data: InboxProfile, id: string): State | typeof unavailable {
  if (!v.is(v.pipe(v.string(), v.uuid()), id)) return unavailable
  const value = data.access(id)
  return value === 'unavailable' ? unavailable : value
}

function save(data: InboxProfile, id: string, state: State) {
  try {
    if (!data.saveAccess(id, state)) return false
    const check = stored(data, id)
    return !('reason' in check) && JSON.stringify(check) === JSON.stringify(state)
  } catch {
    return false
  }
}

function bound(entry: RecordEntry, channel: InboxChannel) {
  if (entry.principalId !== channel.principalId) return false
  return (
    entry.connectionId === channel.connectionId ||
    Boolean(entry.principalId && (entry.grant.persistent || entry.grant.state === 'pending'))
  )
}

function current(grant: InboxGrant, now: number): InboxGrant {
  const until = grant.requested.until
  if (until !== undefined && until <= now && grant.state !== 'revoked' && grant.state !== 'rejected')
    return { ...grant, state: 'expired' }
  return grant
}

function validateAccess(
  grant: InboxGrant,
  channel: InboxChannel,
  rules: InboxRules,
  right: InboxRight | readonly InboxRight[],
  targets: readonly string[]
) {
  if (grant.state === 'expired') return { reason: 'expired' } as const
  if (grant.state === 'revoked') return { reason: 'revoked' } as const
  if (grant.state !== 'approved') return unauthorized
  const approved = grant.requested
  if (approved.provider !== rules.provider || approved.role !== rules.role) return unauthorized
  const scopes = [channel.scope, rules.rights, approved.rights]
  const required = typeof right === 'string' ? [right] : right
  if (!required.length || !scopes.every((rights) => required.every((item) => rights.includes(item))))
    return unauthorized
  if (!targets.every((target) => approved.targets.includes(target) && rules.targets.includes(target)))
    return unauthorized
  return { value: approved.actor }
}

function nextGrant(
  grant: InboxGrant,
  choice: Exclude<InboxAccessDecision, { kind: 'trust' }>['kind']
): InboxGrant | undefined {
  if (choice === 'revoke') return { ...grant, state: 'revoked', generation: randomUUID() }
  if (grant.state !== 'pending' || (choice === 'always' && !grant.canPersist)) return undefined
  return {
    ...grant,
    state: choice === 'reject' ? 'rejected' : 'approved',
    persistent: choice === 'always',
    generation: randomUUID()
  }
}

function repeatProposal(
  record: RecordEntry | undefined,
  channel: InboxChannel,
  requested: InboxGrant['requested'],
  now: number
): GrantResult | undefined {
  const old = record?.grant
  if (record?.registration && record.registration.key === channel.registration?.key) {
    if (record.registration.digest !== channel.registration.digest) return { reason: 'conflict' }
    if (record.grant.state === 'pending') record.connectionId = channel.connectionId
    return { value: current(record.grant, now) }
  }
  if (requested.until !== undefined && requested.until <= now) return { reason: 'expired' }
  if (
    old &&
    JSON.stringify(old.requested) === JSON.stringify(requested) &&
    ['pending', 'approved'].includes(old.state)
  ) {
    return { value: current(old, now) }
  }
}

function propose(
  state: State,
  channel: InboxChannel,
  request: InboxScope,
  rules: InboxRules,
  now: number
): GrantResult {
  const requested = { ...request, provider: rules.provider, role: rules.role }
  if (request.rights.some((r) => !channel.scope.includes(r) || !rules.rights.includes(r))) return unauthorized
  if (request.targets.some((t) => t === request.actor || !rules.targets.includes(t))) return unauthorized
  const record = state.entries.find((entry) => bound(entry, channel))
  const old = record?.grant
  if (old && old.requested.actor !== requested.actor) return unauthorized
  const previousResult = repeatProposal(record, channel, requested, now)
  if (previousResult) return previousResult
  const previous = old?.state === 'approved' || old?.state === 'revoked' ? old.requested : old?.previous
  const parsed = v.safeParse(recordSchema, {
    connectionId: channel.connectionId,
    principalId: channel.principalId,
    registration: channel.registration,
    grant: {
      generation: randomUUID(),
      client: channel.client,
      state: 'pending',
      persistent: false,
      canPersist: Boolean(channel.principalId),
      requested,
      previous
    }
  })
  if (!parsed.success) return invalid
  if (record) Object.assign(record, parsed.output)
  else state.entries.push(parsed.output)
  return { value: parsed.output.grant }
}

export function createAccessStore(data: InboxProfile, clock: () => number = Date.now) {
  function list(inboxId: string): InboxAccessResult {
    const state = stored(data, inboxId)
    if ('reason' in state) return state
    return { value: { trust: state.trust, grants: state.entries.map((entry) => current(entry.grant, clock())) } }
  }
  function decide(inboxId: string, decision: InboxAccessDecision): InboxAccessResult {
    const parsed = v.safeParse(accessDecisionSchema, decision)
    if (!parsed.success) return invalid
    const state = stored(data, inboxId)
    if ('reason' in state) return state
    const choice = parsed.output
    if (choice.kind === 'trust') state.trust = choice.trust
    else {
      const entry = state.entries.find((row) => row.grant.generation === choice.generation)
      if (!entry) return { reason: 'conflict' }
      const grant = nextGrant(current(entry.grant, clock()), choice.kind)
      if (!grant) return unauthorized
      if ('rights' in choice && choice.rights) {
        if (choice.rights.some((right) => !grant.requested.rights.includes(right))) return unauthorized
        grant.requested = { ...grant.requested, rights: choice.rights }
      }
      entry.grant = grant
    }
    return save(data, inboxId, state) ? list(inboxId) : unavailable
  }
  function request(channel: InboxChannel, registration: unknown, rules: InboxRules): GrantResult {
    const parsed = v.safeParse(registrationSchema, registration)
    if (!parsed.success) return invalid
    const state = stored(data, channel.inboxId)
    if ('reason' in state) return state
    const result = propose(state, channel, parsed.output, rules, clock())
    if ('reason' in result) return result
    if (result.value.state !== 'pending') return result
    return save(data, channel.inboxId, state) ? result : unavailable
  }
  // Für jeden neuen Effekt einschließlich bereits reservierter Schreibvorgänge erneut aufrufen.
  function authorize(
    channel: InboxChannel,
    generation: string,
    rules: InboxRules,
    right: InboxRight | readonly InboxRight[],
    targets: readonly string[] = []
  ) {
    const state = stored(data, channel.inboxId)
    if ('reason' in state) return state
    const entry = state.entries.find((row) => row.grant.generation === generation)
    if (!entry || !bound(entry, channel)) return unauthorized
    return validateAccess(current(entry.grant, clock()), channel, rules, right, targets)
  }
  // „verified“ ist die Richtlinie „nur Verifizierte“. Eine direkte Datei bleibt immer lokal zugeschrieben.
  function classifyFile(inboxId: string) {
    const state = stored(data, inboxId)
    return 'reason' in state ? state : { value: state.trust }
  }
  function identity(channel: InboxChannel): GrantResult {
    const state = stored(data, channel.inboxId)
    if ('reason' in state) return state
    const grant = state.entries.find((entry) => bound(entry, channel))?.grant
    return grant ? { value: current(grant, clock()) } : unauthorized
  }
  return { request, authorize, decide, list, classifyFile, identity }
}

// Alle schreibenden Zugriffe laufen beim bestätigten Besitzer. Niemals aus einem laufenden
// run-Aufruf erneut einreihen. Die Prüfung vor der Wirkung ist synchron und liest nur.
export function createInboxAccess(
  data: InboxProfile,
  coordinator: Pick<InboxCoordinator, 'run' | 'resolve'>,
  templateOf?: Parameters<typeof createRoleAuthority>[1]
) {
  const listeners = new Map<string, Set<() => void>>()
  function onChange(id: string, listener: () => void) {
    const group = listeners.get(id) ?? new Set()
    listeners.set(id, group)
    group.add(listener)
    return () => {
      group.delete(listener)
      if (!group.size) listeners.delete(id)
    }
  }
  function changed(id: string) {
    listeners.get(id)?.forEach((listener) => listener())
  }
  const store = createAccessStore(data)
  async function request(channel: InboxChannel & { context: AbsolutePath }, registration: unknown, rules: InboxRules) {
    return coordinator.run(channel.context, async (root) => {
      if (root.id !== channel.inboxId) return unauthorized
      const result = store.request(channel, registration, rules)
      if ('value' in result && result.value.state === 'pending') changed(root.id)
      return result
    })
  }
  async function review(
    context: AbsolutePath,
    live: () => boolean,
    decision?: InboxAccessDecision
  ): Promise<InboxAccessResult> {
    if (!decision) {
      const root = await coordinator.resolve(context)
      return 'value' in root && live() ? store.list(root.value.id) : unavailable
    }
    const result = await coordinator.run(context, async (root) => {
      if (!live()) return unavailable
      const decisionResult = store.decide(root.id, decision)
      if ('value' in decisionResult) changed(root.id)
      return decisionResult
    })
    if ('reason' in result) return result.reason === 'busy' ? unavailable : { reason: result.reason }
    return result
  }
  return {
    roles: createRoleAuthority(data, templateOf),
    onChange,
    request,
    review,
    authorize: store.authorize,
    classifyFile: store.classifyFile,
    identity: store.identity
  }
}

export type InboxAccess = ReturnType<typeof createInboxAccess>
