import { describe, expect, it, vi } from 'vitest'
import { callerScope, createAgentApiGate, type AccessRegister, type OperationHandlers } from '@src/main/agent-api'
import type { AccessVerdict } from '@src/shared/agent-api/access'
import { codex, EXAMPLE_OPERATIONS, ownAgent, U } from '@tests/support/agent-api-example'

type Example = typeof EXAMPLE_OPERATIONS

function setup(verdict: AccessVerdict = { ok: true, level: 'see' }) {
  const ran: string[] = []
  const check = vi.fn<AccessRegister['check']>(() => verdict)
  const handlers: OperationHandlers<Example> = {
    'demo.echo': {
      scope: callerScope,
      run: async ({ input }) => {
        ran.push('demo.echo')
        return { ok: true, value: { said: input.text } }
      }
    },
    'demo.peek': {
      scope: async ({ input }) =>
        input.window === 'weg' ? { reason: 'no-window' } : { environment: U, pageIncluded: false, userActive: true },
      run: async () => {
        ran.push('demo.peek')
        return { ok: true, value: { width: 2 } }
      }
    }
  }
  const gate = createAgentApiGate({ operations: EXAMPLE_OPERATIONS, handlers, access: { check } })
  return { gate, check, ran, handlers }
}

describe('Tor der Agenten-API (agenten-zugriff/14)', () => {
  it('mit Zugriff läuft der Handler, sein Wert kommt nach dem Ausgabeschema', async () => {
    const { gate, check, ran } = setup()
    await expect(gate.answer({ operation: 'demo.echo', caller: ownAgent, input: { text: 'hi' } })).resolves.toEqual({
      ok: true,
      value: { said: 'hi' }
    })
    expect(check).toHaveBeenCalledWith({ caller: ownAgent, required: 'view', environment: U, pageIncluded: true })
    expect(ran).toEqual(['demo.echo'])
  })

  it('das Ziel der Operation geht mit Stufe und Aufrufer an das Register', async () => {
    const { gate, check } = setup()
    await gate.answer({ operation: 'demo.peek', caller: codex, input: {} })
    expect(check).toHaveBeenCalledWith({
      caller: codex,
      required: 'see',
      environment: U,
      pageIncluded: false,
      userActive: true
    })
  })

  it.each(['access-pending', 'no-access', 'access-expired', 'access-revoked', 'outside-scope', 'user-active'] as const)(
    'ohne Zugriff (%s) läuft der Handler nie, der Grund geht ohne askable hinaus',
    async (reason) => {
      const { gate, ran } = setup({ reason, askable: true })
      await expect(gate.answer({ operation: 'demo.peek', caller: codex, input: {} })).resolves.toEqual({ reason })
      await expect(gate.answer({ operation: 'demo.echo', caller: codex, input: { text: 'x' } })).resolves.toEqual({
        reason
      })
      expect(ran).toEqual([])
    }
  )

  it('ohne Zugriff in der eigenen Umgebung erfährt der Aufrufer nicht, ob es das Fenster gibt', async () => {
    const { gate, ran } = setup({ reason: 'access-pending', askable: false })
    await expect(gate.answer({ operation: 'demo.peek', caller: codex, input: { window: 'weg' } })).resolves.toEqual({
      reason: 'access-pending'
    })
    expect(ran).toEqual([])
  })

  it('Reihenfolge: Operation, Aufrufer, Eingabe, Zugriff, Ziel, Zugriff auf das Ziel; keiner davon ruft den Handler', async () => {
    const { gate, check, ran } = setup()
    const nobody = { reason: 'no-caller' } as const
    await expect(gate.answer({ operation: 'demo.nichts', caller: nobody, input: {} })).resolves.toEqual({
      reason: 'unknown-operation'
    })
    await expect(gate.answer({ operation: 'demo.echo', caller: nobody, input: {} })).resolves.toEqual(nobody)
    await expect(gate.answer({ operation: 'demo.echo', caller: codex, input: { text: 3 } })).resolves.toEqual({
      reason: 'invalid-input',
      detail: { path: '/text', rule: 'wrong_type' }
    })
    await expect(gate.answer({ operation: 'demo.peek', caller: codex, input: { window: 'weg' } })).resolves.toEqual({
      reason: 'no-window'
    })
    expect(check).toHaveBeenCalledOnce()
    expect(check).toHaveBeenCalledWith({ caller: codex, required: 'see', environment: U, pageIncluded: true })
    expect(ran).toEqual([])
  })

  it('ein Wurf des Handlers, ein falscher Wert oder ein fremder Grund wird operation-failed', async () => {
    const { handlers } = setup()
    const check = () => ({ ok: true, level: 'see' }) as const
    const broken = (run: OperationHandlers<Example>['demo.echo']['run']) =>
      createAgentApiGate({
        operations: EXAMPLE_OPERATIONS,
        handlers: { ...handlers, 'demo.echo': { scope: callerScope, run } },
        access: { check }
      }).answer({ operation: 'demo.echo', caller: ownAgent, input: { text: 'x' } })
    const failed = { reason: 'operation-failed' }
    await expect(broken(() => Promise.reject(new Error('kaputt')))).resolves.toEqual(failed)
    // @ts-expect-error `said` muss Text sein
    await expect(broken(async () => ({ ok: true, value: { said: 1 } }))).resolves.toEqual(failed)
    // @ts-expect-error `erfunden` ist kein Grund von demo.echo
    await expect(broken(async () => ({ reason: 'erfunden' }))).resolves.toEqual(failed)
  })

  it('die Einzelheit eines Handlers geht mit dem Grund hinaus, aus dem Ziel nur mit Zugriff (agenten-zugriff/30)', async () => {
    const { handlers } = setup()
    const detail = { path: '/window', rule: 'known_option', docs: 'windows' } as const
    const answer = (verdict: AccessVerdict, over: Partial<OperationHandlers<Example>['demo.peek']>) =>
      createAgentApiGate({
        operations: EXAMPLE_OPERATIONS,
        handlers: { ...handlers, 'demo.peek': { ...handlers['demo.peek'], ...over } },
        access: { check: () => verdict }
      }).answer({ operation: 'demo.peek', caller: codex, input: {} })
    const refuse = async () => ({ reason: 'no-window', detail }) as const
    const granted: AccessVerdict = { ok: true, level: 'see' }
    await expect(answer(granted, { run: refuse })).resolves.toEqual({ reason: 'no-window', detail })
    await expect(answer(granted, { scope: refuse })).resolves.toEqual({ reason: 'no-window', detail })
    await expect(answer({ reason: 'access-pending', askable: false }, { scope: refuse })).resolves.toEqual({
      reason: 'access-pending'
    })
  })

  it('der Handler bekommt das Signal des Aufrufs; ist es schon abgebrochen, beginnt er nicht (agenten-zugriff/30)', async () => {
    const { handlers } = setup()
    const run = vi.fn<OperationHandlers<Example>['demo.echo']['run']>(async () => ({ ok: true, value: { said: '' } }))
    const gate = createAgentApiGate({
      operations: EXAMPLE_OPERATIONS,
      handlers: { ...handlers, 'demo.echo': { scope: callerScope, run } },
      access: { check: () => ({ ok: true, level: 'see' }) }
    })
    const leaving = new AbortController()
    const call = { operation: 'demo.echo', caller: ownAgent, input: { text: 'x' }, signal: leaving.signal }
    await gate.answer(call)
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ signal: leaving.signal }))
    leaving.abort()
    await expect(gate.answer(call)).resolves.toEqual({ reason: 'operation-failed' })
    expect(run).toHaveBeenCalledOnce()
  })

  it('Typ: fehlt ein Handler des Katalogs, scheitert das Übersetzen', () => {
    // @ts-expect-error `demo.peek` fehlt
    const missing: OperationHandlers<Example> = {
      'demo.echo': { scope: callerScope, run: async () => ({ reason: 'no-caller' }) }
    }
    expect(Object.keys(missing)).toEqual(['demo.echo'])
  })
})
