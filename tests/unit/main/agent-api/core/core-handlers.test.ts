/**
 * `core.status` durch das Tor (agenten-zugriff/34), mit dem echten Register der Zugriffe: ohne Fenster ein Wert, die
 * Stufe des Aufrufers aus den Einträgen, und kein Handler ohne Token oder Zugriff.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { agentApiHandlers, createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { coreHandlers } from '@src/main/agent-api/core/handlers'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { clientIdSchema, type HeldCaller } from '@src/shared/agent-api/caller'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { noServices } from '@tests/fakes/agent-board'
import { noCatalog } from '@tests/fakes/agent-catalog'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { windowlessCore } from '@tests/fakes/core-status'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { noShow, noViews } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { owner, ownAgent } from '@tests/support/agent-api-example'
import { noChats } from '@tests/fakes/own-chat'

const U = absolutePath('/u')
const clientId = v.parse(clientIdSchema, 'codex-1')
const holder = { kind: 'client', clientId } as const
const codex: HeldCaller = { kind: 'external', client: clientId, connection: 'cli', environment: U }

function setup() {
  let preGranted: Record<string, Record<string, GrantLevel>> = {}
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => preGranted
  })
  const core = {
    ...windowlessCore(() => access.current()),
    windowOpen: vi.fn(() => false),
    openEnvironments: vi.fn((): AbsolutePath[] => [])
  }
  const parts = {
    views: noViews,
    capture: fakeWindowCapture().capture,
    ecsModel: noEcsModel,
    autopilots: noProposals,
    chats: noChats
  }
  const gate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({ ...noShow, ...parts, core, services: noServices, catalog: noCatalog }),
    access
  })
  const status = (caller: Parameters<typeof gate.answer>[0]['caller'] = codex) =>
    gate.answer({ operation: 'core.status', caller, input: {} })
  const preGrant = (level: GrantLevel) => void (preGranted = { [U]: { [`client:${clientId}`]: level } })
  return { access, core, gate, preGrant, status }
}

it('plugins.list liest erst mit Sehen das Projekt des Aufrufers und nimmt keine fremde Umgebung an', async () => {
  const { access, core, gate } = setup()
  const read = vi.spyOn(core, 'listPlugins')
  const ask = (input = {}) => gate.answer({ caller: codex, operation: 'plugins.list', input })
  expect(await ask()).toEqual({ reason: 'access-pending' })
  access.grant(holder, U, 'view')
  expect(await ask()).toEqual({ reason: 'no-access' })
  access.grant(holder, U, 'see')
  expect(await ask({ environment: '/fremd' })).toMatchObject({ reason: 'invalid-input' })
  expect(read).not.toHaveBeenCalled()
  expect(await ask()).toMatchObject({ ok: true, value: { plugins: [{ id: 'probe' }] } })
  expect(read).toHaveBeenCalledExactlyOnceWith(U)
  access.revoke(holder, U)
  expect(await ask()).toEqual({ reason: 'access-revoked' })
  expect(read).toHaveBeenCalledOnce()
})

it('plugins.list bleibt ohne Projektauswahl gesperrt und meldet einen fehlenden Dienst', async () => {
  const { access, core, gate } = setup()
  const read = vi.spyOn(core, 'listPlugins').mockReturnValue(undefined)
  const request = { operation: 'plugins.list', input: {} }
  expect(await gate.forWindow.answer({ ...request, caller: { kind: 'owner', environment: undefined } })).toEqual({
    reason: 'environment-not-open'
  })
  expect(read).not.toHaveBeenCalled()
  access.grant(holder, U, 'see')
  expect(await gate.answer({ ...request, caller: codex })).toEqual({ reason: 'unavailable' })
})

describe('core.status (agenten-zugriff/34)', () => {
  it('nennt ohne Fenster die Fassungen, „kein Fenster“ und die Stufe, danach das Fenster', async () => {
    const { access, core, status } = setup()
    access.grant(holder, U, 'see')
    const value = {
      appVersion: '1.2.3',
      apiVersion: AGENT_API_VERSION,
      window: 'none',
      access: 'see',
      environments: []
    }
    const text = `Minimap 1.2.3 · API ${AGENT_API_VERSION} · kein Fenster · Sehen`
    await expect(status()).resolves.toEqual({ ok: true, value, text })
    core.windowOpen.mockReturnValue(true)
    await expect(status()).resolves.toMatchObject({ value: { ...value, window: 'open' } })
  })

  it('nennt die offene Umgebung des Aufrufers, nie eine fremde (agenten-zugriff/47)', async () => {
    const { access, core, status } = setup()
    access.grant(holder, U, 'see')
    core.openEnvironments.mockReturnValue([absolutePath('/fremd'), U, absolutePath('/u/innen')])
    const said = await status()
    expect(said).toMatchObject({ value: { environments: [U] }, text: expect.stringMatching(/ · Sehen · \/u$/) })
    expect(JSON.stringify(said)).not.toMatch(/fremd|innen/)
  })

  it('nennt die höchste gehaltene Stufe, auch eine vorab erteilte, und legt keine Anfrage an', async () => {
    const { access, preGrant, status } = setup()
    access.grant(holder, U, 'see')
    preGrant('control')
    await expect(status()).resolves.toMatchObject({ value: { access: 'control' } })
    expect(access.overview(U).requests).toEqual([])
  })

  it('ohne Token no-caller, ohne „Sehen“ der Grund des Registers; der Handler läuft nie', async () => {
    const { access, core, status } = setup()
    await expect(status({ reason: 'no-caller' })).resolves.toEqual({ reason: 'no-caller' })
    await expect(status()).resolves.toEqual({ reason: 'access-pending' })
    await expect(status({ ...ownAgent, environment: U })).resolves.toEqual({ reason: 'access-pending' })
    access.grant(holder, U, 'view')
    await expect(status()).resolves.toEqual({ reason: 'no-access' })
    access.grant(holder, U, 'see')
    access.revoke(holder, U)
    await expect(status()).resolves.toEqual({ reason: 'access-revoked' })
    expect(core.windowOpen).not.toHaveBeenCalled()
  })

  it('nennt dem Fenster (owner) die Stufe Steuern, ohne Eintrag und ohne Anfrage (agenten-zugriff/43)', async () => {
    const { access, gate } = setup()
    await expect(gate.forWindow.answer({ operation: 'core.status', caller: owner, input: {} })).resolves.toMatchObject({
      ok: true,
      value: { access: 'control' }
    })
    expect(access.current()).toEqual([])
  })

  it('endet der Zugriff nach dem Tor, antwortet der Handler mit dem Grund und fragt nicht neu an', async () => {
    const { access, core } = setup()
    const scope = { environment: U, pageIncluded: true }
    const { signal } = new AbortController()
    const answer = await coreHandlers({ core })['core.status'].run({ caller: codex, input: {}, signal, scope })
    expect(answer).toEqual({ reason: 'no-access' })
    expect(access.overview(U).requests).toEqual([])
  })
})
