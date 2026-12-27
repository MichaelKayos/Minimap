/** Die lokale Tür im Zusammenbau (agenten-zugriff/16): offen, solange die App läuft; Aufrufer aus den Tokens, Weg `cli`. */
import { describe, expect, it } from 'vitest'
import { callerScope, createAgentApiGate, createSessionTokens, type OperationHandlers } from '@src/main/agent-api'
import { composeAgentDoor } from '@src/main/app/agent-door-parts'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import type { AgentDoorHost } from '@src/main/ports/agent-api-door'
import type { AgentDoorClosedReason, AgentDoorState } from '@src/shared/agent-api/door-state'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { clientId, EXAMPLE_OPERATIONS, U } from '@tests/support/agent-api-example'

type Example = typeof EXAMPLE_OPERATIONS

const handlers: OperationHandlers<Example> = {
  'demo.echo': {
    scope: callerScope,
    run: async ({ caller, input }) => ({
      ok: true,
      value: { said: `${caller.kind === 'external' ? caller.connection : caller.agentId}:${input.text}` }
    })
  },
  'demo.peek': { scope: callerScope, run: async () => ({ ok: true, value: { width: 1 } }) }
}

function setup(
  door = memoryAgentDoor(),
  more: Pick<Parameters<typeof composeAgentDoor>[0], 'onStateChanged' | 'onFailed'> = {}
) {
  const gate = createAgentApiGate({
    operations: EXAMPLE_OPERATIONS,
    handlers,
    access: { check: () => ({ ok: true, level: 'see' }) }
  })
  const sessions = createSessionTokens()
  const clients = {
    recognize: (token: string) =>
      token === 'mmc_gut' ? { clientId, name: 'Codex', environment: U, hint: 'mmc_…', createdAt: 0 } : undefined
  }
  const parts = composeAgentDoor({
    gate,
    sessions,
    clients,
    userData: '/daten',
    system: 'linux',
    host: door.host,
    ...more
  })
  return { door, parts }
}

const ask = (tokens: Record<string, string>) => ({
  apiVersion: AGENT_API_VERSION,
  operation: 'demo.echo',
  input: { text: 'hi' },
  tokens
})

describe('composeAgentDoor', () => {
  it('öffnet die Tür und nennt ihre Adresse als MINIMAP_AGENT_DOOR', async () => {
    const { door, parts } = setup()
    await expect.poll(() => parts.address()).toBe('memory-door-1')
    expect(door.isOpen()).toBe(true)
    expect(parts.variables()).toEqual({ MINIMAP_AGENT_DOOR: 'memory-door-1' })
  })

  it('nennt die Adresse schon, bevor die Tür lauscht: auch früh gestartete Sessions finden sie (P2-8)', () => {
    const door = memoryAgentDoor()
    let opened = false
    const slow: AgentDoorHost = {
      address: door.host.address,
      open: (answer) => new Promise(() => void (opened = answer !== undefined))
    }
    const { parts } = setup({ ...door, host: slow })
    expect(opened).toBe(true)
    expect(parts.variables()).toEqual({ MINIMAP_AGENT_DOOR: 'memory-door-1' })
  })

  it('erkennt einen Client am Client-Token, mit dem Weg cli', async () => {
    const { door, parts } = setup()
    await expect.poll(() => parts.address()).toBeDefined()
    expect(await door.client.ask(ask({ client: 'mmc_gut' }))).toEqual({
      reply: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'cli:hi' }, text: '{"said":"cli:hi"}' }
    })
    expect(await door.client.ask(ask({ agent: 'mma_falsch', client: 'mmc_gut' }))).toMatchObject({
      reply: { reason: 'no-caller' }
    })
  })

  it('dispose schließt die Tür; danach app-not-running', async () => {
    const { door, parts } = setup()
    await expect.poll(() => parts.address()).toBeDefined()
    parts.dispose()
    expect(parts.variables()).toEqual({})
    expect(await door.client.ask(ask({}))).toEqual({ reason: 'app-not-running' })
  })

  it('ein dispose vor dem Öffnen schließt die Tür, sobald sie offen ist', async () => {
    const { door, parts } = setup()
    parts.dispose()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(door.isOpen()).toBe(false)
  })

  it('scheitert das Öffnen, läuft es ohne Tür weiter', async () => {
    const door = memoryAgentDoor()
    door.failOpen = 'listen-failed'
    const { parts } = setup(door)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(parts.address()).toBeUndefined()
    expect(parts.variables()).toEqual({})
  })
})

describe('composeAgentDoor: Zustand der Tür als Wort', () => {
  function watched(door = memoryAgentDoor()) {
    const seen: AgentDoorState[] = []
    const failures: AgentDoorClosedReason[] = []
    const { parts } = setup(door, {
      onStateChanged: (state) => seen.push(state),
      onFailed: (reason) => failures.push(reason)
    })
    return { parts, seen, failures }
  }

  it('öffnet zuerst, dann offen', async () => {
    const { parts, seen } = watched()
    expect(seen).toEqual([])
    expect(parts.state()).toEqual({ state: 'opening' })
    await expect.poll(() => parts.state()).toEqual({ state: 'open' })
    expect(seen).toEqual([{ state: 'open' }])
  })

  it('bleibt beim Öffnen, solange die Tür noch nicht lauscht', () => {
    const door = memoryAgentDoor()
    const slow: AgentDoorHost = { address: door.host.address, open: () => new Promise(() => {}) }
    const { parts, seen } = watched({ ...door, host: slow })
    expect(parts.state()).toEqual({ state: 'opening' })
    expect(seen).toEqual([])
  })

  it.each(['access-list-failed', 'listen-failed', 'file-failed'] as const)(
    'scheitert geschlossen mit dem Grund %s und meldet ihn dem Protokoll',
    async (reason) => {
      const door = memoryAgentDoor()
      door.failOpen = reason
      const { parts, seen, failures } = watched(door)
      await expect.poll(() => parts.state()).toEqual({ state: 'closed', reason })
      expect(seen).toEqual([{ state: 'closed', reason }])
      expect(failures).toEqual([reason])
      expect(await door.client.ask(ask({}))).toEqual({ reason: 'app-not-running' })
    }
  )

  it('ein dispose vor dem Öffnen meldet nie offen', async () => {
    const { parts, seen } = watched()
    parts.dispose()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(seen).toEqual([])
    expect(parts.state()).not.toEqual({ state: 'open' })
  })
})
