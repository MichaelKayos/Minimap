/**
 * Die lokale Tür (agenten-zugriff/16): Fassung vor dem Rahmen, Aufrufer aus den Tokens, dasselbe Tor wie am
 * MCP-Endpunkt, Hülle mit Textfassung; über den Ersatz des Ports wie die CLI sie sieht.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  callerScope,
  createAgentApiGate,
  createAgentDoor,
  type AccessRegister,
  type DoorCallerOf,
  type OperationHandlers
} from '@src/main/agent-api'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { codex, EXAMPLE_OPERATIONS, ownAgent } from '@tests/support/agent-api-example'

type Example = typeof EXAMPLE_OPERATIONS

const handlers: OperationHandlers<Example> = {
  'demo.echo': {
    scope: callerScope,
    run: async ({ input }) => ({ ok: true, value: { said: input.text }, text: `sagt ${input.text}` })
  },
  'demo.peek': { scope: async () => ({ reason: 'no-window' }), run: async () => ({ ok: true, value: { width: 1 } }) }
}

function setup(check: AccessRegister['check'] = () => ({ ok: true, level: 'see' })) {
  const callerOf = vi.fn<DoorCallerOf>(({ agentToken, clientToken }) =>
    agentToken === 'mma_gut' ? ownAgent : clientToken === 'mmc_gut' ? codex : { reason: 'no-caller' }
  )
  const gate = createAgentApiGate({ operations: EXAMPLE_OPERATIONS, handlers, access: { check } })
  return { door: createAgentDoor({ gate, callerOf }), callerOf }
}

const frame = (over: Record<string, unknown> = {}) => ({
  apiVersion: AGENT_API_VERSION,
  operation: 'demo.echo',
  input: { text: 'hi' },
  tokens: { agent: 'mma_gut' },
  folder: '/anderswo',
  ...over
})

describe('Lokale Tür der Agenten-API', () => {
  it('antwortet mit der Hülle und der Textfassung des Handlers', async () => {
    const { door } = setup()
    expect(await door(frame())).toEqual({
      apiVersion: AGENT_API_VERSION,
      ok: true,
      result: { said: 'hi' },
      text: 'sagt hi'
    })
  })

  it('erkennt den Aufrufer an den Tokens, nicht am Ordner', async () => {
    const check = vi.fn<AccessRegister['check']>(() => ({ ok: true, level: 'view' }))
    const { door, callerOf } = setup(check)
    await door(frame({ tokens: { client: 'mmc_gut' } }))
    expect(callerOf).toHaveBeenCalledWith({ agentToken: undefined, clientToken: 'mmc_gut' })
    expect(check).toHaveBeenCalledWith(expect.objectContaining({ caller: codex, environment: codex.environment }))
  })

  it('ohne gültiges Token no-caller', async () => {
    const { door } = setup()
    expect(await door(frame({ tokens: {} }))).toEqual({ apiVersion: AGENT_API_VERSION, ok: false, reason: 'no-caller' })
  })

  it('eine andere Hauptnummer ergibt api-version-mismatch, auch wenn der Rest nicht passt', async () => {
    const { door } = setup()
    expect(await door({ apiVersion: '2.0', operation: 7 })).toEqual({
      apiVersion: AGENT_API_VERSION,
      ok: false,
      reason: 'api-version-mismatch'
    })
    expect(await door(frame({ apiVersion: 'eins' }))).toMatchObject({ reason: 'api-version-mismatch' })
  })

  it('eine neuere Nebennummer geht durch', async () => {
    const { door } = setup()
    expect(await door(frame({ apiVersion: '1.9' }))).toMatchObject({ ok: true })
  })

  it('kein Rahmen oder ein kaputter ergibt invalid-input', async () => {
    const { door } = setup()
    for (const broken of [undefined, 'text', {}, frame({ tokens: 'x' })]) {
      expect(await door(broken)).toEqual({ apiVersion: AGENT_API_VERSION, ok: false, reason: 'invalid-input' })
    }
  })

  it('reicht die Gründe des Tors weiter: unbekannte Operation, Eingabe, Zugriff, Fach', async () => {
    const { door } = setup(() => ({ reason: 'access-pending', askable: true }))
    expect(await door(frame({ operation: 'demo.weg' }))).toMatchObject({ reason: 'unknown-operation' })
    expect(await door(frame({ input: { text: 1 } }))).toMatchObject({ reason: 'invalid-input' })
    expect(await door(frame())).toMatchObject({ reason: 'access-pending' })
    expect(await door(frame({ operation: 'demo.peek', input: {} }))).toMatchObject({ reason: 'access-pending' })
    const granted = setup(() => ({ ok: true, level: 'see' }))
    expect(await granted.door(frame({ operation: 'demo.peek', input: {} }))).toMatchObject({ reason: 'no-window' })
  })

  it('wirft nie: ein Wurf der Erkennung wird operation-failed', async () => {
    const gate = createAgentApiGate({
      operations: EXAMPLE_OPERATIONS,
      handlers,
      access: { check: () => ({ ok: true, level: 'see' }) }
    })
    const door = createAgentDoor({
      gate,
      callerOf: () => {
        throw new Error('kaputt')
      }
    })
    expect(await door(frame())).toMatchObject({ ok: false, reason: 'operation-failed' })
  })

  it('kein Token steht in einer Antwort', async () => {
    const { door } = setup(() => ({ reason: 'no-access', askable: false }))
    expect(JSON.stringify(await door(frame()))).not.toContain('mma_gut')
  })

  it('über den Port: die CLI bekommt dieselbe Antwort', async () => {
    const { door } = setup()
    const pair = memoryAgentDoor()
    await pair.host.open(door)
    expect(await pair.client.ask(frame())).toEqual({
      reply: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'hi' }, text: 'sagt hi' }
    })
  })
})
