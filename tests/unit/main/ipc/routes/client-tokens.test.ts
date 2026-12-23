/** Anfragen der benannten Client-Tokens (agenten-zugriff/15, Q3): je Umgebung des Fensters, Klartext nur beim Anlegen. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createClientTokens } from '@src/main/agent-api'
import { routeClientTokens, type ClientTokenRouteParts } from '@src/main/ipc/routes/client-tokens'
import type { Connection, WindowConnection as Page } from '@src/main/ports/connection'
import { clientIdSchema, type AccessHolder } from '@src/shared/agent-api/caller'
import { CLIENT_TOKEN_PATTERN } from '@src/shared/agent-api/caller-tokens'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { clientTokens as contract } from '@src/shared/contract/client-tokens'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const HERE = absolutePath('/projekte/nordlicht')
const OTHER = absolutePath('/projekte/andere')

async function setup(parts: { tokens?: ClientTokenRouteParts | 'none' } = {}) {
  const ended: AccessHolder[] = []
  let ids = 0
  let clock = 1_000
  const clients = createClientTokens({
    file: memoryClientTokenFile(),
    endAllOf: (holder) => void ended.push(holder),
    now: () => (clock += 1_000),
    newClientId: () => `client-${++ids}`
  })
  await clients.load()
  const windows = new Map<string, AbsolutePath>()
  const route = routeHarness<Connection>((router) =>
    routeClientTokens(
      router,
      parts.tokens === 'none' ? undefined : (parts.tokens ?? clients),
      { environmentOf: (sender) => (windows.has(sender.id) ? { path: windows.get(sender.id)!, name: 'x' } : null) },
      'linux'
    )
  )
  const page = (id: number, environment?: AbsolutePath): Page => {
    const one = fakePage(id)
    if (environment) windows.set(one.id, environment)
    return one
  }
  return { clients, ended, route, page }
}

describe('Route der Client-Tokens', () => {
  it('legt in der Umgebung des Fensters an; der Klartext kommt nur aus „Anlegen“', async () => {
    const { clients, route, page } = await setup()
    const here = page(1, HERE)
    const created = await route.call(contract.create, { name: ' Codex ' }, here)
    if ('reason' in created) throw new Error(created.reason)
    expect(created.token).toMatch(CLIENT_TOKEN_PATTERN)
    expect(created.entry).toEqual({
      clientId: 'client-1',
      name: 'Codex',
      hint: expect.stringMatching(/^mmc_.{4}…$/),
      createdAt: 2_000
    })
    expect(clients.list()[0]!.environment).toBe(HERE)
    const listed = await route.call(contract.list, undefined, here)
    expect(listed).toEqual([created.entry])
    expect(JSON.stringify(listed)).not.toContain(created.token)
    expect(route.log).not.toHaveBeenCalled()
  })

  it('zeigt und widerruft nur Tokens der eigenen Umgebung; zwei gleichen Namens bleiben getrennt', async () => {
    const { route, page, ended } = await setup()
    const here = page(1, HERE)
    const there = page(2, OTHER)
    await route.call(contract.create, { name: 'Codex' }, here)
    await route.call(contract.create, { name: 'Codex' }, here)
    await route.call(contract.create, { name: 'Codex' }, there)
    expect((await route.call(contract.list, undefined, here)).map((row) => row.clientId)).toEqual([
      'client-1',
      'client-2'
    ])
    const foreign = v.parse(clientIdSchema, 'client-3')
    expect(await route.call(contract.revoke, { clientId: foreign }, here)).toEqual({ reason: 'unknown-client' })
    expect(ended).toEqual([])
    const first = v.parse(clientIdSchema, 'client-1')
    expect(await route.call(contract.revoke, { clientId: first }, here)).toEqual({ ok: true })
    expect(ended).toEqual([{ kind: 'client', clientId: first }])
    expect((await route.call(contract.list, undefined, here)).map((row) => row.clientId)).toEqual(['client-2'])
    expect((await route.call(contract.list, undefined, there)).map((row) => row.clientId)).toEqual(['client-3'])
  })

  it('ohne Umgebung leer, Anlegen und Widerrufen gehen nicht', async () => {
    const { route, page, clients } = await setup()
    const start = page(1)
    expect(await route.call(contract.list, undefined, start)).toEqual([])
    expect(await route.call(contract.create, { name: 'Codex' }, start)).toEqual({ reason: 'no-environment' })
    expect(await route.call(contract.revoke, { clientId: v.parse(clientIdSchema, 'x') }, start)).toEqual({
      reason: 'no-environment'
    })
    expect(clients.list()).toEqual([])
  })

  it('ein leerer Name legt nichts an; ohne Tokens im Zusammenbau „nicht gelesen“', async () => {
    const { route, page } = await setup()
    expect(await route.call(contract.create, { name: '   ' }, page(1, HERE))).toEqual({ reason: 'invalid-name' })
    const without = await setup({ tokens: 'none' })
    const here = without.page(1, HERE)
    expect(await without.route.call(contract.list, undefined, here)).toEqual([])
    expect(await without.route.call(contract.create, { name: 'Codex' }, here)).toEqual({ reason: 'not-loaded' })
  })

  it('nur ein Fenster legt an, nie ein lokaler Client oder der Erweiterungs-Host (Q3: nie still aus der CLI)', async () => {
    for (const entry of Object.values(contract)) expect(entry.clients).toEqual(['window'])
    const { route, clients } = await setup()
    await expect(route.call(contract.create, { name: 'Codex' }, fakeConnection('cli-1', 'local'))).rejects.toThrow()
    expect(clients.list()).toEqual([])
  })
})
