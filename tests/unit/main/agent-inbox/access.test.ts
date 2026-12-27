import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createAppData } from '@src/main/adapters/app-data'
import { createAccessStore, createInboxAccess, type InboxChannel } from '@src/main/agent-inbox/access'
import { type AppData } from '@src/main/ports/app-data'
import type { InboxScope } from '@src/shared/agent-inbox/access'

const request = {
  actor: 'agent:builder',
  name: 'Build',
  rights: ['read', 'send'],
  targets: ['agent:reviewer']
} satisfies InboxScope
const channel: InboxChannel = {
  inboxId: 'd6e0d0a6-c8ea-4bfd-a6f4-488471168ec9',
  connectionId: 'c1',
  principalId: 'p1',
  client: 'Build MCP',
  scope: ['read', 'send', 'delegate']
}
const rules = { provider: 'mailbox', role: 'manual', rights: channel.scope, targets: request.targets } as const
const denied = { reason: 'unauthorized' }

describe('Lokale Inbox-Freigaben', () => {
  let folder: string
  let data: AppData
  let now: number
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'inbox-access-'))
    data = createAppData((file) => join(folder, file))
    now = 1000
  })
  afterEach(async () => rm(folder, { recursive: true, force: true }))
  function service() {
    return createAccessStore(jsonInbox(data), () => now)
  }
  function grant(mode: 'once' | 'always' = 'always', until?: number) {
    const access = service()
    const pending = access.request(channel, { ...request, until }, rules)
    if ('reason' in pending) throw new Error(pending.reason)
    expect(pending.value.state).toBe('pending')
    const result = access.decide(channel.inboxId, { kind: mode, generation: pending.value.generation })
    if ('reason' in result) throw new Error(result.reason)
    return result.value.grants[0]!.generation
  }
  it('schränkt einen Antrag auf einzeln bestätigte Rechte ein, erweitert ihn aber nie', () => {
    const access = service()
    const pending = access.request(channel, request, rules)
    if ('reason' in pending) throw new Error(pending.reason)
    const generation = pending.value.generation
    expect(access.decide(channel.inboxId, { kind: 'once', generation, rights: ['delegate'] })).toEqual(denied)
    const allowed = access.decide(channel.inboxId, { kind: 'once', generation, rights: ['read'] })
    if ('reason' in allowed) throw new Error(allowed.reason)
    const id = allowed.value.grants[0]!.generation
    expect(access.authorize(channel, id, rules, 'read')).toEqual({ value: request.actor })
    expect(access.authorize(channel, id, rules, 'send', request.targets)).toEqual(denied)
  })
  it('bindet dauerhafte Freigaben an die bestätigte Inbox und das überprüfte Gegenüber', () => {
    const generation = grant()
    const access = service()
    expect(access.authorize({ ...channel, connectionId: 'c2' }, generation, rules, 'send', request.targets)).toEqual({
      value: request.actor
    })
    expect(access.authorize({ ...channel, principalId: 'fremd' }, generation, rules, 'read')).toEqual(denied)
    expect(
      access.authorize({ ...channel, inboxId: '47b9ad41-995b-412f-b102-51fe93bfa9cd' }, generation, rules, 'read')
    ).toEqual(denied)
    expect(access.authorize(channel, generation, rules, 'send', ['agent:outsider'])).toEqual(denied)
    expect(access.authorize({ ...channel, scope: ['read'] }, generation, rules, 'send')).toEqual(denied)
    expect(access.authorize(channel, generation, { ...rules, rights: ['send'] }, 'read')).toEqual(denied)
  })
  it('verweigert freie Absender und eine durch Dateiinhalte ausgeweitete Berechtigung', () => {
    const access = service()
    const forged = { ...request, from: 'agent:admin' }
    expect(access.request(channel, forged, rules)).toEqual({ reason: 'invalid_input' })
    const generation = grant()
    expect(access.authorize(channel, generation, rules, 'delegate')).toEqual(denied)
    const expanded = { ...request, rights: channel.scope }
    const pending = access.request(channel, expanded, rules)
    expect(pending).toMatchObject({
      value: { state: 'pending', previous: { rights: request.rights }, requested: { rights: expanded.rights } }
    })
    expect(access.authorize(channel, generation, rules, 'read')).toHaveProperty('reason')
    expect(access.decide(channel.inboxId, { kind: 'always', generation })).toEqual({ reason: 'conflict' })
  })
  it('bindet eine einmalige Zustimmung an die Verbindung und beendet sie exakt bei Ablauf', () => {
    const generation = grant('once', 1001)
    expect(service().authorize(channel, generation, rules, 'read')).toEqual({ value: request.actor })
    expect(service().authorize({ ...channel, connectionId: 'c2' }, generation, rules, 'read')).toEqual(denied)
    now = 1001
    expect(service().authorize(channel, generation, rules, 'read')).toEqual({ reason: 'expired' })
  })
  it('prüft vor der Wirkung erneut und respektiert einen inzwischen gespeicherten Widerruf', async () => {
    const generation = grant()
    const running = service()
    const live = () => running.authorize(channel, generation, rules, 'send', request.targets)
    expect(live()).toEqual({ value: request.actor })
    await Promise.resolve()
    expect(service().decide(channel.inboxId, { kind: 'revoke', generation })).toHaveProperty('value')
    expect(live()).toHaveProperty('reason')
    expect(service().authorize(channel, generation, rules, 'read')).toHaveProperty('reason')
  })
  it('lässt bei beschädigtem Stand keine neue Zustimmung zu und behandelt Dateien nur lokal', () => {
    const access = service()
    expect(access.classifyFile(channel.inboxId)).toEqual({ value: 'approval' })
    access.decide(channel.inboxId, { kind: 'trust', trust: 'verified' })
    expect(service().classifyFile(channel.inboxId)).toEqual({ value: 'verified' })
    data.setKey(`inbox-access-${channel.inboxId}.json`, channel.inboxId, { broken: true })
    expect(access.request(channel, request, rules)).toEqual({ reason: 'unavailable' })
  })

  it('sperrt einen Anbieterwechsel bis zur erneuten Zustimmung mit Änderungsvorschau', () => {
    const generation = grant()
    const access = service()
    const changed = { ...rules, provider: 'claude-code', role: 'auto' }
    expect(access.authorize(channel, generation, changed, 'send', request.targets)).toEqual(denied)
    const pending = access.request(channel, request, changed)
    if ('reason' in pending) throw new Error(pending.reason)
    expect(pending.value.previous?.provider).toBe('mailbox')
    expect(pending.value.requested.provider).toBe('claude-code')
    const approved = access.decide(channel.inboxId, { kind: 'always', generation: pending.value.generation })
    if ('reason' in approved) throw new Error(approved.reason)
    expect(
      service().authorize(channel, approved.value.grants[0]!.generation, changed, 'send', request.targets)
    ).toEqual({ value: request.actor })
  })
  it('erlaubt ohne bestätigten dauerhaften Schlüssel nur die eigene Verbindung', () => {
    const access = service()
    const temporary = {
      inboxId: 'd6e0d0a6-c8ea-4bfd-a6f4-488471168ec9',
      connectionId: 'c1',
      client: 'MCP',
      scope: channel.scope
    }
    const pending = access.request(temporary, request, rules)
    if ('reason' in pending) throw new Error(pending.reason)
    const generation = pending.value.generation
    expect(access.decide(channel.inboxId, { kind: 'always', generation })).toEqual(denied)
    expect(access.decide(channel.inboxId, { kind: 'reject', generation })).toMatchObject({
      value: { grants: [{ state: 'rejected' }] }
    })
    expect(access.authorize(temporary, generation, rules, 'read')).toEqual(denied)
    expect(access.request(temporary, { ...request, until: now }, rules)).toEqual({ reason: 'expired' })
  })

  it('verweigert konkurrierende Schreiber und reicht Entscheidungen nur an den Besitzer weiter', async () => {
    const context = absolutePath(folder)
    const root = { context, root: context, id: channel.inboxId, checkout: null }
    const owner = createInboxAccess(jsonInbox(data), {
      run: async (_, work) => work(root),
      resolve: async () => ({ value: root })
    })
    const peer = createInboxAccess(jsonInbox(data), {
      run: async () => ({ reason: 'busy' }),
      resolve: async () => ({ value: root })
    })
    const pending = await owner.request({ ...channel, context }, request, rules)
    if ('reason' in pending) throw new Error(pending.reason)
    const command = { kind: 'always', generation: pending.value.generation } as const
    expect(await peer.review(context, () => true, command)).toEqual({ reason: 'unavailable' })
    expect(await owner.review(context, () => false, command)).toEqual({ reason: 'unavailable' })
    const result = await owner.review(context, () => true, command)
    if ('reason' in result) throw new Error(result.reason)
    const generation = result.value.grants[0]!.generation
    expect(await peer.request({ ...channel, context }, request, rules)).toEqual({ reason: 'busy' })
    expect(peer.authorize(channel, generation, rules, 'read')).toEqual({ value: request.actor })
    await owner.review(context, () => true, { kind: 'revoke', generation })
    expect(peer.authorize(channel, generation, rules, 'read')).toHaveProperty('reason')
    expect(await peer.review(context, () => true)).toMatchObject({ value: { grants: [{ state: 'revoked' }] } })
  })
})
