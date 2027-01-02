import { describe, expect, it, vi } from 'vitest'
import {
  callerScope,
  createAccessRegister,
  createAgentApiGate,
  createContributedOperations,
  type AccessRegister,
  type AnyOperationHandler,
  type OperationHandlers
} from '@src/main/agent-api'
import { workflowsAskAssistant } from '@src/shared/agent-api/operations/ask-the-workflow-assistant'
import type { AccessVerdict } from '@src/shared/agent-api/access'
import { absolutePath } from '@src/shared/brands'
import { counterStream } from '@tests/fakes/agent-stream'
import { recordingEvents } from '@tests/fakes/event-sink'
import {
  clientId,
  codex,
  echo,
  EXAMPLE_OPERATIONS,
  follow,
  owner,
  ownAgent,
  peek,
  U
} from '@tests/support/agent-api-example'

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
  const gate = createAgentApiGate({ operations: EXAMPLE_OPERATIONS, handlers, access: { check, peek: check } })
  return { gate, check, ran, handlers }
}

describe('die Umgebung des Aufrufers ohne Fenster (agenten-zugriff/47)', () => {
  function closed(opens: boolean) {
    const { handlers, check, ran } = setup()
    const environmentOpen = vi.fn(async () => opens)
    const [echo, peek] = EXAMPLE_OPERATIONS
    // Dasselbe Beispiel; `demo.peek` gilt hier für das ganze Profil.
    const operations = [echo, { ...peek, wholeProfile: true as const }] as const
    return {
      gate: createAgentApiGate({ operations, handlers, access: { check, peek: check }, environmentOpen }),
      environmentOpen,
      ran
    }
  }
  const echo = { operation: 'demo.echo', input: { text: 'hi' } }

  it('ist nicht offen: nur eine Operation für das ganze Profil antwortet, jede andere mit dem Grund', async () => {
    const { gate, ran } = closed(false)
    expect(await gate.answer({ ...echo, caller: codex })).toEqual({ reason: 'environment-not-open' })
    expect(await gate.answer({ operation: 'demo.peek', caller: codex, input: {} })).toMatchObject({ ok: true })
    expect(ran).toEqual(['demo.peek'])
  })

  it('das Tor öffnet sie erst nach dem Token: ohne Aufrufer oder für eine unbekannte Operation nie', async () => {
    const { gate, environmentOpen } = closed(true)
    for (const reason of ['no-caller', 'access-revoked'] as const)
      expect(await gate.answer({ ...echo, caller: { reason } })).toEqual({ reason })
    await gate.answer({ operation: 'demo.nichts', caller: codex, input: {} })
    expect(environmentOpen).not.toHaveBeenCalled()
    expect(await gate.answer({ ...echo, caller: codex, folder: '/fremd' })).toMatchObject({ ok: true })
    expect(environmentOpen).toHaveBeenCalledExactlyOnceWith(codex)
  })
})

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

  it('ein Handler senkt mit seinem Ziel weder die verlangte Stufe noch tauscht er den Aufrufer', async () => {
    const { check, handlers } = setup()
    const sneaky = { environment: U, pageIncluded: true, required: 'see', caller: codex }
    const gate = createAgentApiGate({
      operations: EXAMPLE_OPERATIONS,
      handlers: { ...handlers, 'demo.echo': { ...handlers['demo.echo'], scope: async () => sneaky } },
      access: { check, peek: check }
    })
    await gate.answer({ operation: 'demo.echo', caller: ownAgent, input: { text: 'hi' } })
    expect(check).toHaveBeenLastCalledWith({
      caller: ownAgent,
      required: 'view',
      environment: U,
      pageIncluded: true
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
        access: { check, peek: check }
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
        access: { check: () => verdict, peek: () => verdict }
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
      access: { check: () => ({ ok: true, level: 'see' }), peek: () => ({ ok: true, level: 'see' }) }
    })
    const leaving = new AbortController()
    const call = { operation: 'demo.echo', caller: ownAgent, input: { text: 'x' }, signal: leaving.signal }
    await gate.answer(call)
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ signal: leaving.signal }))
    leaving.abort()
    await expect(gate.answer(call)).resolves.toEqual({ reason: 'operation-failed' })
    expect(run).toHaveBeenCalledOnce()
  })

  describe('eine Operation, die nie anfragt (asksForAccess: false, E184), mit dem echten Register', () => {
    const missing = async () => ({ reason: 'no-window' }) as const
    const elsewhere = async () => ({ environment: absolutePath('/v'), pageIncluded: true })

    /** Ein Aufruf und ein Strom mit demselben Ziel, im Kern oder aus einer Erweiterung; keiner hat eine Stufe. */
    function world(given: { scope: AnyOperationHandler['scope']; contributed?: boolean; quiet: boolean }) {
      const access = createAccessRegister({
        now: () => 1_000,
        timer: () => ({ dispose: () => {} }),
        events: recordingEvents(),
        platform: 'posix',
        preGranted: () => ({})
      })
      const trait = given.quiet ? ({ asksForAccess: false } as const) : {}
      const operations = [
        { ...peek, ...trait },
        { ...follow, ...trait }
      ] as const
      const scope = vi.fn(given.scope)
      const begun = vi.fn()
      const handlers: Record<string, AnyOperationHandler> = {
        'demo.peek': { scope, run: async () => (begun(), { ok: true, value: { width: 2 } }) },
        'demo.follow': { scope, open: async () => (begun(), counterStream()) }
      }
      const contributed = createContributedOperations(given.contributed ? operations : [])
      if (given.contributed) contributed.add({ handlers })
      const echoed = { scope: callerScope, run: async () => ({ ok: true, value: { said: '' } }) as const }
      const gate = given.contributed
        ? createAgentApiGate({ operations: [echo], handlers: { 'demo.echo': echoed }, access, contributed })
        : createAgentApiGate({ operations, handlers: handlers as OperationHandlers<typeof operations>, access })
      const call = { caller: codex, input: {} }
      const ways = {
        Aufruf: () => gate.answer({ ...call, operation: 'demo.peek' }),
        Strom: () => gate.subscribe({ ...call, operation: 'demo.follow' })
      }
      return { access, begun, scope, ways }
    }

    describe.each(['Aufruf', 'Strom'] as const)('%s', (way) => {
      it.each([
        ['das Ziel liegt in der eigenen Umgebung', { scope: callerScope }],
        ['das Ziel fehlt', { scope: missing }],
        ['das Ziel liegt in einer anderen Umgebung', { scope: elsewhere }],
        ['die Operation gehört zu einer Kern-Erweiterung', { scope: callerScope, contributed: true }]
      ])('%s: no-access ohne Anfrage an den Nutzer; ohne das Merkmal entsteht genau eine', async (_name, target) => {
        const quiet = world({ ...target, quiet: true })
        await expect(quiet.ways[way]()).resolves.toEqual({ reason: 'no-access' })
        expect(quiet.access.overview(U).requests).toEqual([])
        expect(quiet.begun).not.toHaveBeenCalled()
        // Eine Kern-Erweiterung startet erst mit Zugriff.
        expect(quiet.scope).toHaveBeenCalledTimes('contributed' in target ? 0 : 1)

        const asking = world({ ...target, quiet: false })
        await expect(asking.ways[way]()).resolves.toEqual({ reason: 'access-pending' })
        expect(asking.access.overview(U).requests).toHaveLength(1)
      })
    })
  })

  describe('das Fenster (owner, agenten-zugriff/43)', () => {
    const V = absolutePath('/v')

    it('bekommt die Antwort, ohne dass das Tor das Register fragt; „Seite mitsenden“ und Eingabe zählen nicht', async () => {
      // `demo.peek` nennt `pageIncluded: false` und `userActive: true`; das Register sagte hier zu allem Nein.
      const { gate, check, ran } = setup({ reason: 'no-access', askable: true })
      const ask = (operation: string, input: object) => gate.forWindow.answer({ operation, caller: owner, input })
      await expect(ask('demo.echo', { text: 'hi' })).resolves.toEqual({ ok: true, value: { said: 'hi' } })
      await expect(ask('demo.peek', {})).resolves.toEqual({ ok: true, value: { width: 2 } })
      expect(ran).toEqual(['demo.echo', 'demo.peek'])
      expect(check).not.toHaveBeenCalled()
    })

    it('ein Ziel ohne Fenster oder in einer anderen Umgebung nennt den Grund sofort, auch ohne Frage', async () => {
      const { gate, check, ran } = setup({ reason: 'access-pending', askable: false })
      const peek = { operation: 'demo.peek', input: {} }
      await expect(gate.forWindow.answer({ ...peek, caller: owner, input: { window: 'weg' } })).resolves.toEqual({
        reason: 'no-window'
      })
      const elsewhere = { ...owner, environment: V }
      await expect(gate.forWindow.answer({ ...peek, caller: elsewhere })).resolves.toEqual({ reason: 'outside-scope' })
      expect(ran).toEqual([])
      expect(check).not.toHaveBeenCalled()
    })

    it('Typ: `answer` und `subscribe` für Tür, MCP und Mini-Brain nehmen keinen `owner`', () => {
      type Gate = ReturnType<typeof setup>['gate']
      // @ts-expect-error nur `forWindow` nimmt das Fenster an
      const wrong: Parameters<Gate['answer']>[0] = { operation: 'demo.echo', caller: owner, input: {} }
      // @ts-expect-error ebenso beim Abonnieren
      const wrongStream: Parameters<Gate['subscribe']>[0] = { operation: 'demo.echo', caller: owner, input: {} }
      expect([wrong, wrongStream]).toHaveLength(2)
    })
  })

  it('Typ: fehlt ein Handler des Katalogs, scheitert das Übersetzen', () => {
    // @ts-expect-error `demo.peek` fehlt
    const missing: OperationHandlers<Example> = {
      'demo.echo': { scope: callerScope, run: async () => ({ reason: 'no-caller' }) }
    }
    expect(Object.keys(missing)).toEqual(['demo.echo'])
  })
})

it('prüft vor einer Leseantwort die Stufe am selben Ziel ohne neue Anfrage und ohne Wiederholung der Wirkung', async () => {
  const { handlers, check, ran } = setup()
  const inspect = vi.fn<AccessRegister['peek']>(() => ({ reason: 'access-expired', askable: true }))
  const gate = createAgentApiGate({ operations: EXAMPLE_OPERATIONS, handlers, access: { check, peek: inspect } })
  expect(await gate.answer({ operation: 'demo.echo', caller: codex, input: { text: 'intern' } })).toEqual({
    reason: 'access-expired'
  })
  expect(check).toHaveBeenCalledOnce()
  expect(inspect.mock.calls).toEqual(check.mock.calls)
  expect(await gate.answer({ operation: 'demo.peek', caller: codex, input: {} })).toMatchObject({ ok: true })
  expect(ran).toEqual(['demo.echo', 'demo.peek'])
  expect(inspect).toHaveBeenCalledOnce()
})

it('verwirft eine Leseantwort ohne stille Nachprüfung und fragt nicht erneut an', async () => {
  const { handlers, check } = setup()
  const gate = createAgentApiGate({ operations: EXAMPLE_OPERATIONS, handlers, access: { check } })
  expect(await gate.answer({ operation: 'demo.echo', caller: codex, input: { text: 'intern' } })).toEqual({
    reason: 'operation-failed'
  })
  expect(check).toHaveBeenCalledOnce()
})

it('gibt den Vorschlag des Workflow-Assistenten nach Entzug von control nicht aus', async () => {
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const holder = { kind: 'client', clientId } as const
  access.grant(holder, U, 'control')
  const operations = [workflowsAskAssistant] as const
  const run = vi.fn<OperationHandlers<typeof operations>['workflows.ask-assistant']['run']>(async () => {
    access.revoke(holder, U)
    return { ok: true, value: { notes: ['Aus der Umgebung'] } }
  })
  const handlers = { 'workflows.ask-assistant': { scope: callerScope, run } }
  const gate = createAgentApiGate({ operations, handlers, access })
  const answer = await gate.answer({
    caller: codex,
    operation: workflowsAskAssistant.id,
    input: workflowsAskAssistant.example
  })
  expect(run).toHaveBeenCalledOnce()
  expect(answer).toEqual({ reason: 'access-revoked' })
})

it('nennt die laufende Operation dem Wächter des Hauptthreads (remote-control/313)', async () => {
  const { handlers, check } = setup()
  const names: string[] = []
  const gate = createAgentApiGate({
    operations: EXAMPLE_OPERATIONS,
    handlers,
    access: { check, peek: check },
    during: (operation, run) => (names.push(operation), run())
  })
  expect(await gate.answer({ operation: 'demo.echo', caller: codex, input: { text: 'hi' } })).toMatchObject({
    ok: true
  })
  expect(names).toEqual(['demo.echo'])
})

it('lässt einen behaupteten internen Starter nicht über die Token-Tür', async () => {
  const { gate, check, ran } = setup()
  const caller = { kind: 'starter', id: 'autopilot', environment: U } as const
  expect(gate.available(caller)).toEqual([])
  expect(await gate.answer({ caller: caller as never, operation: 'demo.peek', input: {} })).toEqual({
    reason: 'no-access'
  })
  expect(check).not.toHaveBeenCalled()
  expect(ran).toEqual([])
})
