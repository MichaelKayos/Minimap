import { jsonProviderRules } from '@src/main/adapters/app-data/provider-profile'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { createProviderPolicy, createProviderRegistry } from '@src/main/providers'
import { offerRequest } from '@src/shared/sessions/provider-offer'
import { absolutePath } from '@src/shared/brands'
import { turnInputSchema } from '@src/shared/agent-provider'

const root = absolutePath('/a')
const input = parse(turnInputSchema, {
  cwd: root,
  threadId: 't',
  agentId: 'a',
  deliveryId: 'd',
  runId: 'r',
  session: { kind: 'new', id: 's' },
  prompt: 'Test',
  capabilityProfile: 'read-only',
  deadline: 100
})
const rules = (value: Record<string, unknown>) =>
  createProviderPolicy(jsonProviderRules({ readChecked: () => ({ ok: true, value }) }), 'posix', 'test')
const target = { instanceId: 'test', kind: 'terminal' } as const
describe('Lokale Grenzen', () => {
  it('meldet erst einen bestätigten Turn und bei ausbleibendem Abschluss einen unbekannten Ausgang', async () => {
    const finish = vi.fn()
    const start = vi.fn(() => finish)
    const policy = createProviderPolicy(
      jsonProviderRules({ readChecked: () => ({ ok: true, value: {} }) }),
      'posix',
      'test',
      undefined,
      undefined,
      start
    )
    const provider = policy.turns(
      {
        async *startTurn() {
          yield { kind: 'started' }
          yield { kind: 'failure', reason: 'permission-required' }
        }
      },
      'gemini'
    )
    const signal = new AbortController().signal
    const stream = provider.startTurn(input, signal)[Symbol.asyncIterator]()
    expect(start).not.toHaveBeenCalled()
    await stream.next()
    expect(start).toHaveBeenCalledWith(input.runId, root, 'gemini')
    await stream.return?.()
    expect(finish).toHaveBeenCalledWith('unknown')
    const received = []
    for await (const event of provider.startTurn(input, signal)) received.push(event.kind)
    expect(received).toEqual(['started', 'failure'])
    expect(finish).toHaveBeenLastCalledWith('ended')
  })

  it('fehlendes Git sperrt neue Arbeit und Automatik, ohne eine laufende Sitzung abzutrennen', () => {
    let ready = false
    const policy = createProviderPolicy(
      jsonProviderRules({ readChecked: () => ({ ok: true, value: {} }) }),
      'posix',
      'test',
      undefined,
      () => ready
    )
    expect(policy.terminal(root)).toBe(false)
    expect(policy.automation(root)).toBe(false)
    expect(policy.setup(root)).toBe(false)
    expect(policy.allows(root, { instanceId: 'test', kind: 'native' })).toBe(false)
    expect(policy.attach(root, root)).toBe(true)
    ready = true
    expect(policy.terminal(root)).toBe(true)
    expect(policy.automation(root)).toBe(true)
    expect(policy.setup(root)).toBe(true)
  })
  it('schränkt Angebote vor der Probe und bei einer geänderten Regel erneut ein', async () => {
    const config = { trusted: true, models: ['m'], readOnly: true }
    const policy = rules({ '/a': config })
    const registry = createProviderRegistry()
    const request = parse(offerRequest, { instanceId: 'test', kind: 'native' })
    const probe = vi.fn(async () => registry.offer(request))
    expect(await policy.offer(root, parse(offerRequest, target), probe)).toEqual({ reason: 'permission-required' })
    expect(probe).not.toHaveBeenCalled()
    const reply = await policy.offer(root, request, async () => ({
      value: {
        target: request,
        state: 'ready',
        actions: ['start'],
        options: {
          models: ['m', 'x'].map((id) => ({ id, efforts: [], defaultEffort: null })),
          profiles: ['approval', 'read-only']
        }
      }
    }))
    expect(reply).toMatchObject({ value: { options: { models: [{ id: 'm' }], profiles: ['read-only'] } } })
    const pending = policy.offer(root, request, probe)
    config.trusted = false
    expect(await pending).toEqual({ reason: 'permission-required' })
  })
  it('berücksichtigt alle übergeordneten Regeln, auch für externe Worktrees', () => {
    const policy = rules({ '/a': { trusted: false }, '/a/b': { trusted: true } })
    expect(policy.terminal('/a/b')).toBe(false)
    expect(policy.terminal('/x', '/a/b')).toBe(false)
    expect(policy.terminal('/ab')).toBe(true)
    expect(policy.setup('/a')).toBe(false)
    expect(rules({ '/a': { trusted: true, program: 'fremd' } }).terminal(root)).toBe(false)
    expect(
      createProviderPolicy(
        jsonProviderRules({ readChecked: () => ({ ok: true, value: undefined }) }),
        'posix',
        'test'
      ).terminal(root)
    ).toBe(true)
  })
  it.each(['io', 'corrupt', 'unsupported-version'] as const)(
    'sperrt bei %s Start, Vorbereitung und Anhängen',
    (reason) => {
      const policy = createProviderPolicy(
        jsonProviderRules({ readChecked: () => ({ ok: false, reason }) }),
        'posix',
        'test'
      )
      expect(policy.terminal(root)).toBe(false)
      expect(policy.setup(root)).toBe(false)
      expect(policy.attach(root)).toBe(false)
      expect(policy.attach(root, root)).toBe(false)
    }
  )
  it('gestattet nur zugelassene Instanzen, Arten, Modelle und Übergaben', () => {
    const policy = rules({
      '/a': { trusted: true, instances: ['test'], kinds: ['terminal'], models: ['m'], handoffs: false }
    })
    expect(policy.terminal(root, root, 'm')).toBe(true)
    expect(policy.terminal(root, root, 'other')).toBe(false)
    expect(policy.terminal(root)).toBe(false)
    expect(policy.allows(root, { ...target, kind: 'native' })).toBe(false)
    expect(policy.allows(root, { ...target, instanceId: 'other' })).toBe(false)
    expect(policy.allows(root, { ...target, handoff: true })).toBe(false)
  })
  it('setzt ein Turn-Profil nicht mit einer bestätigten Lesesperre gleich', async () => {
    const startTurn = vi.fn(async function* () {
      yield { kind: 'started' as const }
    })
    for (const rule of [{ readOnly: true }, { autonomous: false }, { trusted: false }]) {
      const policy = rules({ '/a': { trusted: true, ...rule } })
      const turns = policy.turns({ startTurn })
      const events = []
      for await (const event of turns.startTurn(input, new AbortController().signal)) events.push(event)
      expect(events).toEqual([{ kind: 'failure', reason: 'permission-required' }])
      expect(policy.automation(root, root)).toBe(false)
    }
    expect(startTurn).not.toHaveBeenCalled()
    const events = []
    for await (const event of rules({}).turns({ startTurn }).startTurn(input, new AbortController().signal))
      events.push(event)
    expect(events).toEqual([{ kind: 'started' }])
  })
  it('sperrt bei veraltetem Katalog nur explizite Modellwahlen und prüft Aufwand je Modell', async () => {
    const registry = createProviderRegistry()
    const models = [{ id: 'm', efforts: ['low'], defaultEffort: null }]
    const availability = vi.fn(async () => ({ value: { version: '2', catalogue: { version: '1', models } } }))
    registry.register({ instanceId: 'test', terminal: { strategy: 'direct', launch: vi.fn(), availability } })
    const offer = (options?: { model: string; effort?: string }) =>
      registry.offer(parse(offerRequest, { ...target, options }))
    expect(await offer()).toMatchObject({ value: { options: { models: [] } } })
    expect(await offer({ model: 'm' })).toEqual({ reason: 'invalid-options' })
    availability.mockResolvedValue({ value: { version: '2', catalogue: { version: '2', models } } })
    expect(await offer({ model: 'm', effort: 'low' })).toMatchObject({ value: { state: 'ready' } })
    expect(await offer({ model: 'm', effort: 'high' })).toEqual({ reason: 'invalid-options' })
  })
})

it('prüft Start, Übernahme und automatische Turns gegen die konkrete Instanz', () => {
  const policy = rules({ '/a': { trusted: true, instances: ['gemini'], kinds: ['terminal', 'turn'] } })
  expect(policy.terminal(root)).toBe(false)
  expect(policy.terminal(root, root, undefined, 'gemini')).toBe(true)
  expect(policy.attach(root, root, undefined, 'gemini')).toBe(true)
  expect(policy.automation(root, root, undefined, 'gemini')).toBe(true)
  const restricted = rules({ '/a': { trusted: true, instances: ['claude'] } })
  expect(restricted.terminal(root, root, undefined, 'gemini')).toBe(false)
  expect(restricted.attach(root, root, undefined, 'gemini')).toBe(false)
  expect(restricted.automation(root, root, undefined, 'gemini')).toBe(false)
})
