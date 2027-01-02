/**
 * Die Agenten-API im Zusammenbau (agenten-zugriff/08): Client-Tokens mit Namen im Fenster des Zugriffs, unter
 * „Vorab erteilt“ je Umgebung, und ein Widerruf, der Zugriffe beendet und den vorab erteilten Zugriff aus der Einstellung nimmt.
 */
import { readingOver } from '@tests/fakes/file-reading'
import { describe, expect, it, vi } from 'vitest'
import { composeAgentApiWiring } from '@src/main/app/agent-api-wiring'
import { absolutePath } from '@src/shared/brands'
import { clientTokens as clientTokensContract } from '@src/shared/contract/client-tokens'
import { agentDoor as agentDoorContract } from '@src/shared/contract/agent-door'
import { fakePage } from '@tests/fakes/connection'
import { settingDefaults, type SettingKey, type SettingValues } from '@src/shared/settings'
import { doorRequest } from '@src/shared/agent-api/door-frames'
import { noServices } from '@tests/fakes/agent-board'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryDeviceFile } from '@tests/fakes/devices'
import { memoryGrantJournalFile } from '@tests/fakes/grant-journal'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { windowlessCore } from '@tests/fakes/core-status'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { noShow, noViews } from '@tests/fakes/views'
import { noChats } from '@tests/fakes/own-chat'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { deferred } from '@tests/support/deferred'
import { pairOne } from '@tests/support/device-stock'

const U = absolutePath('/u')
const V = absolutePath('/v')
const page = fakePage(1)

type OpenWithoutWindow = Parameters<typeof composeAgentApiWiring>[1]['openWithoutWindow']

type ApiSources = Partial<Parameters<typeof composeAgentApiWiring>[1]>

async function setup(headless = false, openWithoutWindow?: OpenWithoutWindow, more: ApiSources = {}) {
  const values: SettingValues = { ...settingDefaults() }
  const listeners: ((key: SettingKey) => void)[] = []
  const settings = {
    get: <K extends SettingKey>(key: K) => values[key],
    setAtGate: <K extends SettingKey>(key: K, value: SettingValues[K]) => {
      values[key] = value
      for (const listener of listeners) listener(key)
    },
    onSet: (listener: (key: SettingKey) => void) => {
      listeners.push(listener)
      return () => undefined
    }
  }
  const door = memoryAgentDoor()
  const api = composeAgentApiWiring(
    {
      events: recordingEvents(),
      settings,
      files: memoryFiles({}),
      registry: { pages: () => [page], environmentOf: () => null },
      own: (resource) => resource,
      platform: 'linux'
    },
    {
      endpoint: { mount: () => ({ dispose: () => {} }) },
      sessionTokens: { recognize: () => undefined, ended: () => false },
      clientTokenFile: memoryClientTokenFile(),
      canonicalPath: async (path) => path,
      views: noViews,
      steering: noShow.steering,
      fileReading: readingOver(memoryFiles({})),
      previewFields: { field: () => ({ reason: 'no-window' }) },
      ticketCopies: { field: () => ({ reason: 'no-window' }) },
      capture: fakeWindowCapture().capture,
      ecsModel: noEcsModel,
      chats: noChats,
      services: noServices,
      boardRoot: async () => '.scratch',
      feed: undefined,
      onWindowClosed: () => () => undefined,
      core: windowlessCore(),
      log: { error: vi.fn(), warn: vi.fn() },
      ...(openWithoutWindow && { openWithoutWindow }),
      door: headless ? undefined : { host: door.host, userData: '/daten' },
      ...more
    }
  )
  let token = ''
  await vi.waitFor(async () => {
    const created = await api.clientTokens.create('Codex im Terminal', U)
    expect(created).toHaveProperty('token')
    if ('token' in created) token = created.token
  })
  const clientId = api.clientTokens.list()[0]!.clientId
  return { api, values, clientId, door, token }
}

describe('composeAgentApiWiring', () => {
  it('ein Client heißt wie sein Client-Token und steht unter „Vorab erteilt“ seiner Umgebung', async () => {
    const { api, clientId } = await setup()
    await expect(api.agentAccess.window.preGrants(U)).resolves.toContainEqual({
      holder: { kind: 'client', clientId },
      name: 'Codex im Terminal',
      level: 'off'
    })
    await expect(api.agentAccess.window.preGrants(V)).resolves.not.toContainEqual(
      expect.objectContaining({ holder: { kind: 'client', clientId } })
    )
  })

  it('Anlegen und Widerrufen melden jedem Fenster client-tokens.changed', async () => {
    const { api, clientId } = await setup()
    const sent = () => page.send.mock.calls.filter(([channel]) => channel === clientTokensContract.changed.channel)
    const afterCreate = sent().length
    expect(afterCreate).toBeGreaterThan(0)
    await api.clientTokens.revoke(clientId)
    expect(sent()).toHaveLength(afterCreate + 1)
  })

  it('die Tür öffnet und meldet jedem Fenster agent-door.state-changed mit offen', async () => {
    const { api } = await setup()
    await vi.waitFor(() => expect(api.agentDoor.state()).toEqual({ state: 'open' }))
    const sent = page.send.mock.calls.filter(([channel]) => channel === agentDoorContract.stateChanged.channel)
    expect(sent.map(([, value]) => value)).toContainEqual({ state: 'open' })
  })

  it('ohne Fenster (Autopilot) öffnet keine Tür: keine Variablen, kein Zustandswechsel', async () => {
    const { api, door } = await setup(true)
    await Promise.resolve()
    expect(door.isOpen()).toBe(false)
    expect(api.doorVariables()).toEqual({})
    expect(api.agentDoor.state()).toEqual({ state: 'opening' })
  })

  it('Widerruf: der Zugriff endet, der vorab erteilte Zugriff fällt aus der Einstellung, das Tor erkennt niemanden', async () => {
    const { api, values, clientId } = await setup()
    api.agentAccess.register.preGrant({ kind: 'client', clientId }, U, 'view')
    expect(values.agentApiAccess).toEqual({ [U]: { [`client:${clientId}`]: 'view' } })
    await api.clientTokens.revoke(clientId)
    // Leer statt weg: So erbt ein Worktree danach nicht vom Hauptordner (app-rahmen/133).
    expect(values.agentApiAccess).toEqual({ [U]: {} })
    const codex = { kind: 'external', client: clientId, connection: 'mcp', environment: U } as const
    expect(api.access.check({ caller: codex, required: 'view', environment: U, pageIncluded: true })).toMatchObject({
      reason: 'access-revoked'
    })
    await expect(
      api.gate.answer({ operation: 'view.show', caller: { reason: 'no-caller' }, input: {} })
    ).resolves.toEqual({ reason: 'no-caller' })
  })

  it('öffnet den Ordner des Client-Tokens erst beim Aufruf und nicht mehr, wenn es bis dahin widerrufen ist (agenten-zugriff/47)', async () => {
    const opens = vi.fn<NonNullable<OpenWithoutWindow>>(async () => ({ ok: true }))
    const { api, clientId, door, token } = await setup(false, opens)
    const ask = (client: string) =>
      door.client.ask(doorRequest({ operation: 'view.windows', input: {}, tokens: { client }, folder: V }))
    await vi.waitFor(() => expect(door.isOpen()).toBe(true))
    await ask(token.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A')))
    expect(opens).not.toHaveBeenCalled()
    await ask(token)
    expect(opens).toHaveBeenCalledExactlyOnceWith(U, expect.any(Function), clientId)
    const stillWanted = opens.mock.lastCall?.[1]
    expect(stillWanted?.()).toBe(true)
    await api.clientTokens.revoke(clientId)
    expect(stillWanted?.()).toBe(false)
    expect(await ask(token)).toMatchObject({ reply: { reason: 'no-caller' } })
    expect(opens).toHaveBeenCalledOnce()
  })

  it('widerruft nur den ersten von zwei Clients am selben Ordner sofort, auch bei Schreibfehler', async () => {
    const file = memoryClientTokenFile()
    const released = vi.fn()
    const opens = vi.fn<NonNullable<OpenWithoutWindow>>(async () => ({ ok: true }))
    const { api, clientId, door, token } = await setup(false, opens, { clientTokenFile: file, clientRevoked: released })
    const other = await api.clientTokens.create('Zweiter', U)
    if ('reason' in other) throw new Error(other.reason)
    for (const id of [clientId, other.entry.clientId])
      api.agentAccess.register.preGrant({ kind: 'client', clientId: id }, U, 'see')
    const ask = (client: string) =>
      door.client.ask(doorRequest({ operation: 'view.windows', input: {}, tokens: { client } }))
    await vi.waitFor(() => expect(door.isOpen()).toBe(true))
    for (const client of [token, other.token]) expect(await ask(client)).toMatchObject({ reply: { ok: true } })
    expect(opens.mock.calls.map(([path, , id]) => [path, id])).toEqual([
      [U, clientId],
      [U, other.entry.clientId]
    ])
    file.failWrites = true
    const revoked = api.clientTokens.revoke(clientId)
    expect(released).toHaveBeenCalledExactlyOnceWith(clientId)
    expect(await revoked).toEqual({ reason: 'write-failed' })
    expect(await ask(token)).toMatchObject({ reply: { reason: 'no-caller' } })
    expect(await ask(other.token)).toMatchObject({ reply: { ok: true } })
    file.failWrites = false
    await api.clientTokens.revoke(clientId)
    expect(released).toHaveBeenCalledOnce()
    await api.clientTokens.revoke(other.entry.clientId)
    expect(released.mock.calls).toEqual([[clientId], [other.entry.clientId]])
  })

  it.each(['view.windows', 'core.status'])(
    'Widerruf während der Ordnerprüfung sperrt auch den laufenden Aufruf %s',
    async (operation) => {
      const checking = deferred<void>()
      const resume = deferred<void>()
      const opened = vi.fn()
      const { api, clientId, door, token } = await setup(false, async (path, stillWanted, id) => {
        checking.resolve()
        await resume.promise
        if (!stillWanted()) return { reason: 'folder-not-found' }
        opened(path, id)
        return { ok: true }
      })
      await vi.waitFor(() => expect(door.isOpen()).toBe(true))
      const result = door.client.ask(doorRequest({ operation, input: {}, tokens: { client: token } }))
      await checking.promise
      await api.clientTokens.revoke(clientId)
      resume.resolve()
      expect(await result).toMatchObject({ reply: { reason: 'access-revoked' } })
      expect(opened).not.toHaveBeenCalled()
      expect(api.access.overview(U).requests).toEqual([])
    }
  )

  it('die lokale Tür der CLI führt zum selben Tor und nennt ihre Adresse für Sessions (agenten-zugriff/16)', async () => {
    const { api, door, token } = await setup()
    await vi.waitFor(() => expect(api.doorVariables()).toHaveProperty('MINIMAP_AGENT_DOOR'))
    const asked = await door.client.ask(
      doorRequest({ operation: 'view.windows', input: {}, tokens: { client: token } })
    )
    expect(asked).toMatchObject({ reply: { ok: false, reason: 'access-pending' } })
    const stranger = await door.client.ask(doorRequest({ operation: 'view.windows', input: {}, tokens: {} }))
    expect(stranger).toMatchObject({ reply: { ok: false, reason: 'no-caller' } })
  })

  it('Schalter mcpServerMinimap aus: die Tür antwortet server-disabled, auch für eine laufende Session; an wieder das Tor', async () => {
    const { api, door, token, values } = await setup()
    await vi.waitFor(() => expect(api.doorVariables()).toHaveProperty('MINIMAP_AGENT_DOOR'))
    const ask = () => door.client.ask(doorRequest({ operation: 'view.windows', input: {}, tokens: { client: token } }))
    values.mcpServerMinimap = false
    expect(await ask()).toMatchObject({ reply: { ok: false, reason: 'server-disabled' } })
    // Das Fenster (owner) fragt das nackte Tor: Der Schalter gilt Tür und Server (agenten-zugriff/43).
    const own = { operation: 'view.windows', caller: { kind: 'owner', environment: U }, input: {} } as const
    await expect(api.gate.forWindow.answer(own)).resolves.toEqual({ ok: true, value: { windows: [] } })
    values.mcpServerMinimap = true
    expect(await ask()).toMatchObject({ reply: { ok: false, reason: 'access-pending' } })
  })

  it('schließt das Fenster, endet der ruhende Bildschirm eines Geräts sofort (agenten-zugriff/49)', async () => {
    const closed: (() => void)[] = []
    const { api } = await setup(false, undefined, {
      grantJournalFile: memoryGrantJournalFile(),
      deviceFile: memoryDeviceFile(),
      onWindowClosed(listener) {
        closed.push(listener)
        return () => void closed.splice(closed.indexOf(listener), 1)
      }
    })
    const token = await pairOne(api.devices!)
    let open = true
    const value = { sequence: 1, status: 'free' as const, writable: false, turns: [] }
    const screen = { snapshot: async () => ({ seq: 1, value }), subscribe: () => ({ dispose: () => undefined }) }
    const phone = api.gate.forDevice(token, {
      ...{ session: () => U, project: () => undefined, hasWindow: () => open },
      terminal: () => ({ screen: () => screen, send: vi.fn(), act: vi.fn() })
    })
    const answer = await phone.subscribe('remote.screen', { session: 's' })
    if ('reason' in answer) throw new Error(answer.reason)
    const stream = answer[Symbol.asyncIterator]()
    expect((await stream.next()).value).toHaveProperty('snapshot')
    const waiting = stream.next()
    open = false
    for (const listener of [...closed]) listener()
    expect((await waiting).value).toEqual({ reason: 'no-window' })
    expect(closed).toEqual([])
  })
})
