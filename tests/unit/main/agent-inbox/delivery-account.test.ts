/** Zustellungen im Standardkonto des Ordners (mehrere-konten/08): zwei Konten, nie ein Ausweichen. */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import type { BundlePolicy } from '@src/main/agent-inbox/delivery-bundles'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { AccountHold } from '@src/main/ports/unattended-account'
import type { ProviderAuthStatus, TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { absolutePath } from '@src/shared/brands'
import { instanceId } from '@src/shared/sessions/provider-target'
import { deliveryProgress, fixtureRuntime, message, noReply, snapshot } from './delivery-fixture'

const root = absolutePath('/projekt')
const id = (text: string) => parse(instanceId, text)
let dir = ''
let engine: DeliveryEngine | undefined
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'minimap-konto-'))
})
afterEach(async () => {
  await engine?.close()
  await rm(dir, { recursive: true, force: true })
})

async function build(standard: string | undefined, bundling?: BundlePolicy) {
  const opened = await loadDeliveryJournal(
    inboxJournal((...parts) => absolutePath(join(dir, ...parts))),
    root
  )
  if ('reason' in opened) throw new Error(opened.reason)
  const state = {
    standard: standard === undefined ? undefined : id(standard),
    status: new Map<string, ProviderAuthStatus>(),
    holds: new Map<string, AccountHold>(),
    /** Was der nächste Turn in dem Konto meldet; ohne Eintrag endet er ohne Antwort. */
    events: new Map<string, TurnEvent>()
  }
  const turns: [account: string, session: TurnInput['session']][] = []
  const asked: string[] = []
  const providerFor = vi.fn((_kind: string, account = 'ohne Konto') => ({
    authStatus: async () => {
      asked.push(account)
      return state.status.get(account) ?? 'signed-in'
    },
    turns: {
      async *startTurn(input: TurnInput) {
        turns.push([account, input.session])
        const event = state.events.get(account)
        state.events.delete(account)
        yield event ?? noReply
      }
    }
  }))
  const accounts = {
    of: () => state.standard,
    stopIn: () => undefined,
    hold: async (account: string | undefined) =>
      account ? state.holds.get(account) : { reason: 'account-missing' as const }
  }
  const runtime = { ...fixtureRuntime(), providerFor, accounts, bundling }
  engine = new DeliveryEngine(root, opened, runtime, deliveryProgress().publish)
  await engine.initialize()
  engine.resume()
  const live = engine
  const row = (index = 0) => live.snapshot().deliveries[index]
  const reaches = (expected: object, index = 0) => vi.waitFor(() => expect(row(index)).toMatchObject(expected))
  const saved = () => [...opened.deliveries.values()]
  return { engine: live, state, turns, asked, reaches, row, saved }
}

describe('Inbox im Standardkonto', () => {
  it.each<AccountHold>([{ reason: 'rate-limited', open: false }, { reason: 'account-off' }])(
    'fragt für Codex die Sperre seines einen Kontos ($reason), ohne es am Auftrag zu nennen',
    async (hold) => {
      const { engine, state, turns, reaches, saved } = await build('claude:arbeit')
      const base = snapshot([message(1)])
      const codex = { ...base, profiles: base.profiles.map((profile) => ({ ...profile, provider: 'codex' as const })) }
      state.holds.set('codex', hold)
      await engine.observe(codex)
      await reaches({ status: 'blocked', reason: hold.reason })
      expect(turns).toEqual([])
      state.holds.clear()
      await engine.observe(codex)
      await reaches({ status: 'completed' })
      expect(turns.map(([account]) => account)).toEqual(['ohne Konto'])
      expect(saved()[0]?.account).toBeUndefined()
    }
  )

  it('stellt nur dort zu und fragt nur dessen Anmeldung', async () => {
    const { engine, turns, asked, reaches } = await build('claude:arbeit')
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'completed' })
    expect(turns.map(([account]) => account)).toEqual(['claude:arbeit'])
    expect(new Set(asked)).toEqual(new Set(['claude:arbeit']))
  })

  it('wartet abgemeldet, obwohl das andere Konto bereit ist, und läuft nach der Anmeldung dort weiter', async () => {
    const { engine, state, turns, asked, reaches } = await build('claude:arbeit')
    state.status.set('claude:arbeit', 'signed-out')
    const source = snapshot([message(1)])
    await engine.observe(source)
    await reaches({ status: 'blocked', reason: 'signed-out', attempt: 0 })
    expect(inboxAttention(source, engine.snapshot()).map(({ kind }) => kind)).toContain('signed-out')
    expect(asked).not.toContain('claude')
    state.status.delete('claude:arbeit')
    await engine.observe(source)
    await reaches({ status: 'completed' })
    expect(turns.map(([account]) => account)).toEqual(['claude:arbeit'])
  })

  it.each<[string, AccountHold]>([
    ['entfernt', { reason: 'account-missing' }],
    ['doppelt', { reason: 'account-duplicate' }],
    ['im Projekt aus', { reason: 'account-off' }],
    ['nicht erreichbar', { reason: 'account-unreachable' }],
    ['am Limit', { reason: 'rate-limited', open: false }]
  ])('wartet mit dem Grund, wenn es %s ist, und fragt kein Konto', async (_name, hold) => {
    const { engine, state, turns, asked, reaches } = await build('claude:arbeit')
    state.holds.set('claude:arbeit', hold)
    const source = snapshot([message(1)])
    await engine.observe(source)
    await reaches({ status: 'blocked', reason: hold.reason, attempt: 0 })
    expect(inboxAttention(source, engine.snapshot()).map(({ kind }) => kind)).toContain(hold.reason)
    expect([turns, asked]).toEqual([[], []])
    state.holds.clear()
    await engine.refresh()
    await reaches({ status: 'completed' })
  })

  it('startet nichts, solange das Standardkonto nicht lesbar ist', async () => {
    const { engine, turns, reaches } = await build(undefined)
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'blocked', reason: 'account-missing' })
    expect(turns).toEqual([])
  })

  it('am Limit ohne Zeitpunkt läuft der Auftrag erst, wenn der Nutzer ihn selbst ausführt', async () => {
    const { engine, state, turns, reaches, row } = await build('claude:arbeit')
    state.holds.set('claude:arbeit', { reason: 'rate-limited', open: true })
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'blocked', reason: 'rate-limited' })
    await engine.refresh()
    expect(turns).toEqual([])
    expect(await engine.control({ id: row()!.id, action: 'retry' })).toEqual({ ok: true })
    await reaches({ status: 'completed' })
    expect(turns.map(([account]) => account)).toEqual(['claude:arbeit'])
  })

  it('setzt ein Gespräch in seinem Konto fort, auch wenn das Standardkonto gewechselt hat', async () => {
    const { engine, state, turns, reaches } = await build('claude:arbeit')
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'completed' })
    state.standard = id('claude')
    await engine.observe(snapshot([message(1), message(2)]))
    await reaches({ status: 'completed' }, 1)
    expect(turns.map(([account, { kind }]) => [account, kind])).toEqual([
      ['claude:arbeit', 'new'],
      ['claude:arbeit', 'resume']
    ])
    expect(turns[1]![1].id).toBe(turns[0]![1].id)
  })

  it('beginnt eine verlorene Session im heutigen Standardkonto neu', async () => {
    const { engine, state, turns, reaches } = await build('claude:arbeit')
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'completed' })
    state.standard = id('claude')
    state.events.set('claude:arbeit', { kind: 'failure', reason: 'session-not-found' })
    await engine.observe(snapshot([message(1), message(2)]))
    await reaches({ status: 'completed' }, 1)
    expect(turns.map(([account, { kind }]) => [account, kind])).toEqual([
      ['claude:arbeit', 'new'],
      ['claude:arbeit', 'resume'],
      ['claude', 'new']
    ])
  })
})

describe('Bündel im Standardkonto (agent-inbox/55)', () => {
  // Was schon wartet, gehört zusammen; das Ruhefenster prüft `delivery-bundling.test.ts`.
  const together: BundlePolicy = { quietMs: 0, longestMs: 0, count: 20, bytes: 20_000 }
  const both = [message(1), message(2)]
  const statesOf = (engine: DeliveryEngine) =>
    engine.snapshot().deliveries.map(({ status, reason }) => (reason ? [status, reason] : [status]))

  it.each<[string, AccountHold | undefined]>([
    ['signed-out', undefined],
    ['account-missing', { reason: 'account-missing' }],
    ['account-unreachable', { reason: 'account-unreachable' }],
    ['rate-limited', { reason: 'rate-limited', open: false }]
  ])('wartet als Ganzes mit %s und läuft danach in einem Turn desselben Kontos', async (reason, hold) => {
    const { engine, state, turns, saved } = await build('claude:arbeit', together)
    if (hold) state.holds.set('claude:arbeit', hold)
    else state.status.set('claude:arbeit', 'signed-out')
    await engine.observe(snapshot(both))
    expect(statesOf(engine)).toEqual([
      ['blocked', reason],
      ['blocked', reason]
    ])
    // Noch lief nichts, also führt keine Nachricht: Jede wartende steht für sich, keine zusätzlich als hängend.
    expect(inboxAttention(snapshot(both), engine.snapshot()).map(({ kind }) => kind)).toEqual([reason, reason])
    expect(turns).toEqual([])
    state.holds.clear()
    state.status.clear()
    await engine.refresh()
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([['completed'], ['completed']]))
    expect(turns.map(([account]) => account)).toEqual(['claude:arbeit'])
    const [first, lead] = saved()
    expect(first).toMatchObject({ bundle: lead?.id, account: 'claude:arbeit', sessionId: lead?.sessionId })
    expect(lead?.account).toBe('claude:arbeit')
  })

  it('nimmt am Limit ohne Zeitpunkt die übrigen mit, wenn der Nutzer eine Nachricht ausführt', async () => {
    const { engine, state, turns, row } = await build('claude:arbeit', together)
    state.holds.set('claude:arbeit', { reason: 'rate-limited', open: true })
    await engine.observe(snapshot(both))
    expect(turns).toEqual([])
    expect(await engine.control({ id: row()!.id, action: 'retry' })).toEqual({ ok: true })
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([['completed'], ['completed']]))
    expect(turns).toHaveLength(1)
  })

  it('wiederholt ein am Limit gescheitertes Bündel als Ganzes und neu gebündelt', async () => {
    const { engine, state, turns, row, saved } = await build('claude:arbeit', together)
    state.events.set('claude:arbeit', { kind: 'failure', reason: 'rate-limited' })
    await engine.observe(snapshot(both))
    const limited = ['failed', 'rate-limited']
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([limited, limited]))
    state.holds.set('claude:arbeit', { reason: 'rate-limited', open: true })
    expect(await engine.control({ id: row()!.id, action: 'retry' })).toEqual({ ok: true })
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([['completed'], ['completed']]))
    expect(turns).toHaveLength(2)
    // Das aufgehobene Limit ist keine Freigabe des Auftrags.
    expect(saved().map(({ approved, attempt }) => [approved, attempt])).toEqual([
      [false, 2],
      [false, 2]
    ])
  })

  async function lost(hold?: AccountHold) {
    const world = await build('claude:arbeit', together)
    const { engine, state, reaches } = world
    await engine.observe(snapshot([message(1)]))
    await reaches({ status: 'completed' })
    state.standard = id('claude')
    if (hold) state.holds.set('claude', hold)
    state.events.set('claude:arbeit', { kind: 'failure', reason: 'session-not-found' })
    await engine.observe(snapshot([message(1), message(2), message(3)]))
    return world
  }

  it('beginnt nach einer verlorenen Session als Ganzes im heutigen Standardkonto neu', async () => {
    const { engine, turns, saved } = await lost()
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([['completed'], ['completed'], ['completed']]))
    expect(turns.map(([account, { kind }]) => [account, kind])).toEqual([
      ['claude:arbeit', 'new'],
      ['claude:arbeit', 'resume'],
      ['claude', 'new']
    ])
    const [, member, lead] = saved()
    const run = { account: 'claude', sessionId: turns[2]![1].id, runId: lead?.runId }
    expect(member).toMatchObject({ ...run, bundle: lead?.id })
    expect(lead).toMatchObject(run)
  })

  it('weicht nach einer verlorenen Session nicht aus, wenn das Standardkonto nicht bereit ist', async () => {
    const { engine, turns } = await lost({ reason: 'account-unreachable' })
    const gone = ['failed', 'session-not-found']
    await vi.waitFor(() => expect(statesOf(engine)).toEqual([['completed'], gone, gone]))
    expect(turns.map(([account]) => account)).toEqual(['claude:arbeit', 'claude:arbeit'])
  })
})
