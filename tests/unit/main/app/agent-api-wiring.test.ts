/**
 * Die Agenten-API im Zusammenbau (agenten-zugriff/08): Client-Tokens mit Namen im Fenster des Zugriffs, unter
 * „Vorab erteilt“ je Umgebung, und ein Widerruf, der Zugriffe beendet und den vorab erteilten Zugriff aus der Einstellung nimmt.
 */
import { describe, expect, it, vi } from 'vitest'
import { composeAgentApiWiring } from '@src/main/app/agent-api-wiring'
import { absolutePath } from '@src/shared/brands'
import { clientTokens as clientTokensContract } from '@src/shared/contract/client-tokens'
import { agentDoor as agentDoorContract } from '@src/shared/contract/agent-door'
import { fakePage } from '@tests/fakes/connection'
import { settingDefaults, type SettingKey, type SettingValues } from '@src/shared/settings'
import { doorRequest } from '@src/shared/agent-api/door-frames'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { noShow, noViews } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const V = absolutePath('/v')
const page = fakePage(1)

async function setup(headless = false) {
  const values: SettingValues = { ...settingDefaults() }
  const listeners: ((key: SettingKey) => void)[] = []
  const settings = {
    get: <K extends SettingKey>(key: K) => values[key],
    set: <K extends SettingKey>(key: K, value: SettingValues[K]) => {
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
      views: noViews,
      steering: noShow.steering,
      capture: fakeWindowCapture().capture,
      ecsModel: noEcsModel,
      log: { error: vi.fn() },
      door: headless ? undefined : { host: door.host, userData: '/daten' }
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
    expect(values.agentApiAccess).toEqual({})
    const codex = { kind: 'external', client: clientId, connection: 'mcp', environment: U } as const
    expect(api.access.check({ caller: codex, required: 'view', environment: U, pageIncluded: true })).toMatchObject({
      reason: 'access-revoked'
    })
    await expect(
      api.gate.answer({ operation: 'view.show', caller: { reason: 'no-caller' }, input: {} })
    ).resolves.toEqual({ reason: 'no-caller' })
  })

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
    values.mcpServerMinimap = true
    expect(await ask()).toMatchObject({ reply: { ok: false, reason: 'access-pending' } })
  })
})
