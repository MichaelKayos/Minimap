import * as v from 'valibot'
import { beforeEach, expect, it, vi } from 'vitest'
import { composeAccess } from '@src/main/app/access-parts'
import { routeAgentAccess } from '@src/main/ipc/routes/agent-access'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { PreGrantedAccess } from '@src/main/agent-api'
import { agentIdSchema, clientIdSchema, type AccessHolder, type Caller } from '@src/shared/agent-api/caller'
import { absolutePath } from '@src/shared/brands'
import { agentAccess } from '@src/shared/contract/agent-access'
import type { SettingKey } from '@src/shared/settings'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const U = absolutePath('/u')
const V = absolutePath('/v')
const clientId = v.parse(clientIdSchema, 'codex-1')
const client: AccessHolder = { kind: 'client', clientId }
const codex: Caller = { kind: 'external', client: clientId, connection: 'cli', environment: U }
const inU = fakePage(1)
const inV = fakePage(2)
const start = fakePage(3)

let stored: PreGrantedAccess = {}

function setup() {
  const listeners = new Set<(key: SettingKey) => void>()
  const settings = {
    get: () => stored,
    set: (_key: 'agentApiAccess', value: PreGrantedAccess) => {
      stored = value
      for (const listener of listeners) listener('agentApiAccess')
    },
    onSet: (listener: (key: SettingKey) => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
  const files = {
    list: vi.fn(async () => [
      { name: 'reviewer.md', kind: 'file' as const },
      { name: 'Kein Profil.md', kind: 'file' as const },
      { name: 'notizen.txt', kind: 'file' as const }
    ])
  }
  const paths = new Map<string, string>([
    [inU.id, U],
    [inV.id, V]
  ])
  const registry = {
    pages: () => [inU, inV, start],
    environmentOf: (page: { id: string }) => {
      const path = paths.get(page.id)
      return path ? ({ path: absolutePath(path) } as never) : null
    }
  }
  const own = <R>(resource: R) => resource
  const { access, agentAccess: parts } = composeAccess({
    events: recordingEvents('test', () => 1),
    platform: 'linux',
    settings: settings as never,
    files: files as never,
    registry,
    own
  })
  const route = routeHarness<Page>((router) => routeAgentAccess(router, parts, registry))
  return { access, route }
}

beforeEach(() => {
  stored = {}
  vi.clearAllMocks()
})

it('Liste, Erteilen höchstens bis zur erbetenen Stufe und Ereignis nur an Fenster der Umgebung', async () => {
  const { access, route } = setup()
  access.check({ caller: codex, required: 'see', environment: U, pageIncluded: true })
  const listed = await route.call(agentAccess.list, undefined, inU)
  expect(listed.requests).toEqual([{ holder: client, name: 'codex-1', level: 'see', since: expect.any(Number) }])
  expect(inU.send).toHaveBeenCalledWith(agentAccess.changed.channel, listed)
  expect(inV.send).toHaveBeenCalledWith(agentAccess.changed.channel, { grants: [], requests: [] })
  expect(start.send).not.toHaveBeenCalled()

  expect(await route.call(agentAccess.grant, { holder: client, level: 'control', duration: '1h' }, inU)).toEqual({
    reason: 'above-request'
  })
  expect(await route.call(agentAccess.grant, { holder: client, level: 'see', duration: '1h' }, inV)).toEqual({
    reason: 'no-request'
  })
  expect(await route.call(agentAccess.grant, { holder: client, level: 'see', duration: '1h' }, start)).toEqual({
    reason: 'no-environment'
  })
  expect(await route.call(agentAccess.grant, { holder: client, level: 'view', duration: '1h' }, inU)).toEqual({
    ok: true
  })
  const [grant] = (await route.call(agentAccess.list, undefined, inU)).grants
  expect(grant).toMatchObject({ name: 'codex-1', level: 'view', until: 'app', preGranted: false })
})

it('Ablehnen, Beenden und Alle beenden gelten nur in der Umgebung des Fensters', async () => {
  const { access, route } = setup()
  access.check({ caller: codex, required: 'see', environment: U, pageIncluded: true })
  await route.call(agentAccess.decline, { holder: client }, inV)
  expect((await route.call(agentAccess.list, undefined, inU)).requests).toHaveLength(1)
  await route.call(agentAccess.decline, { holder: client }, inU)
  expect((await route.call(agentAccess.list, undefined, inU)).requests).toEqual([])

  access.grant(client, U, 'see')
  access.grant(client, V, 'see')
  await route.call(agentAccess.revoke, { holder: client }, inU)
  expect((await route.call(agentAccess.list, undefined, inU)).grants).toEqual([])
  await route.call(agentAccess.revokeAll, undefined, inV)
  expect((await route.call(agentAccess.list, undefined, inV)).grants).toEqual([])
  expect(await route.call(agentAccess.list, undefined, start)).toEqual({ grants: [], requests: [] })
})

it('ein abgelehnter Client bleibt in „Vorab erteilt“ und gilt nach dem Erteilen dort wieder', async () => {
  const { access, route } = setup()
  access.check({ caller: codex, required: 'see', environment: U, pageIncluded: true })
  await route.call(agentAccess.decline, { holder: client }, inU)
  expect(access.check({ caller: codex, required: 'see', environment: U, pageIncluded: true })).toEqual({
    reason: 'no-access',
    askable: false
  })
  expect(await route.call(agentAccess.preGrants, undefined, inU)).toContainEqual({
    holder: client,
    name: 'codex-1',
    level: 'off'
  })
  await route.call(agentAccess.setPreGrant, { holder: client, level: 'see' }, inU)
  expect(access.check({ caller: codex, required: 'see', environment: U, pageIncluded: true })).toEqual({
    ok: true,
    level: 'see'
  })
})

it('Vorab erteilt: Zeilen je Agent und bekanntem Client, Schreiben in die Einstellung, Beenden nimmt sie heraus', async () => {
  stored = { '/u/': { 'client:codex-1': 'see' }, '/v': { 'client:gemini': 'view' } }
  const { route } = setup()
  expect(await route.call(agentAccess.preGrants, undefined, inU)).toEqual([
    { holder: { kind: 'agent', agentId: v.parse(agentIdSchema, 'reviewer') }, name: 'reviewer', level: 'view' },
    { holder: client, name: 'codex-1', level: 'see' }
  ])
  await route.call(
    agentAccess.setPreGrant,
    { holder: { kind: 'agent', agentId: v.parse(agentIdSchema, 'reviewer') }, level: 'control' },
    inU
  )
  expect(stored['/u/']).toEqual({ 'client:codex-1': 'see', 'agent:reviewer': 'control' })
  expect(inU.send).toHaveBeenCalled()
  await route.call(agentAccess.revoke, { holder: client }, inU)
  expect(stored['/u/']).toEqual({ 'agent:reviewer': 'control' })
  await route.call(agentAccess.revokeAll, undefined, inU)
  expect(stored).toEqual({ '/v': { 'client:gemini': 'view' } })
  expect(await route.call(agentAccess.preGrants, undefined, start)).toEqual([])
})
