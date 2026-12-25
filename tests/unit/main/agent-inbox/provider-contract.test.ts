/**
 * Der Vertrag der Zustellung gegen jeden Anbieter (agent-inbox/17): derselbe Ablauf mit dem echten Adapter von Claude
 * Code, Codex, Ollama und Gemini. Was hier steht, gilt für jeden Anbieter; was nur eine CLI kann, prüft ihr Adaptertest.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { AccountHold } from '@src/main/ports/unattended-account'
import type { DeliveryReason } from '@src/shared/agent-inbox/delivery'
import { inboxProviders, type ModelStep } from '@tests/fakes/provider-turns'
import { deliveryBench, wait } from './delivery-bench.testutil'
import { names } from './delivery-fixture'

const locked: AccountHold = { reason: 'rate-limited', open: false }
const reply = (body: string) => ({ kind: 'reply', body })

describe.each(inboxProviders)('Zustellung über $provider', (provider) => {
  const build = deliveryBench(provider)

  it('schreibt die Antwort und setzt die Session mit der nächsten Nachricht fort', async () => {
    const { cli, answers, observe, reaches } = await build([reply('Erstens'), reply('Zweitens')])
    await observe([1])
    await reaches({ status: 'completed' })
    await observe([1, 2])
    await reaches({ status: 'completed' }, 1)
    expect(answers.map(({ decision }) => decision)).toEqual([reply('Erstens'), reply('Zweitens')])
    expect(cli.seen.map(({ resumed }) => resumed)).toEqual([false, true])
    expect(cli.seen[1]!.sessionId).toBe(cli.seen[0]!.sessionId)
    expect(cli.alive()).toBe(0)
  })

  it('baut eine verlorene Session einmal neu auf', async () => {
    const { cli, observe, reaches } = await build([])
    await observe([1])
    await reaches({ status: 'completed' })
    cli.forget()
    await observe([1, 2])
    await reaches({ status: 'completed' }, 1)
    expect(cli.seen).toHaveLength(2)
    expect(cli.seen[1]!.sessionId).not.toBe(cli.seen[0]!.sessionId)
  })

  it('setzt nach einem Fehler vor dem Start keine Session fort, die es nie gab', async () => {
    const kinds: string[] = []
    const installed: { turns?: AgentTurns } = {}
    const turns: AgentTurns = {
      async *startTurn(input, signal) {
        kinds.push(input.session.kind)
        if (installed.turns) yield* installed.turns.startTurn(input, signal)
        else yield { kind: 'failure', reason: 'signed-out' }
      }
    }
    const agent = { authStatus: async () => 'signed-in' as const, turns }
    const { cli, engine, observe, reaches } = await build([], { provider: agent, providerFor: () => agent })
    await observe([1])
    await reaches({ status: 'failed', reason: 'signed-out' })
    expect(engine.snapshot().deliveries[0]!.sessionId).toBeUndefined()
    installed.turns = cli.turns
    await observe([1, 2])
    await reaches({ status: 'completed' }, 1)
    expect(kinds).toEqual(['new', 'new'])
  })

  it('beginnt neu, wenn der Anbieter die Session nach dem Turn verworfen hat, ohne einen Start zu verlieren', async () => {
    const kinds: string[] = []
    const real: { turns?: AgentTurns } = {}
    const turns: AgentTurns = {
      async *startTurn(input, signal) {
        kinds.push(input.session.kind)
        for await (const event of real.turns!.startTurn(input, signal))
          yield event.kind === 'result' ? { ...event, sessionEnded: true } : event
      }
    }
    const agent = { authStatus: async () => 'signed-in' as const, turns }
    const { cli, engine, observe, reaches } = await build([], { provider: agent, providerFor: () => agent })
    real.turns = cli.turns
    await observe([1])
    await reaches({ status: 'completed' })
    await observe([1, 2])
    await reaches({ status: 'completed', attempt: 1 }, 1)
    expect(kinds).toEqual(['new', 'new'])
    expect(engine.snapshot().deliveries.map(({ sessionId }) => sessionId)).toEqual([undefined, undefined])
  })

  it('bündelt wartende Nachrichten in einen Turn', async () => {
    const bundling = { quietMs: 0, longestMs: 0, count: 2, bytes: 20_000 }
    const { cli, answers, observe, reaches } = await build([reply('Beides')], { bundling })
    await observe([1, 2])
    await reaches({ status: 'completed' })
    await reaches({ status: 'completed' }, 1)
    expect(cli.seen).toHaveLength(1)
    expect(cli.seen[0]!.text).toContain('2/2')
    expect(answers).toHaveLength(1)
  })

  it('lässt eine Nachricht an einen beschäftigten Empfänger warten und bricht nur auf Wunsch ab', async () => {
    const { cli, engine, observe, reaches } = await build(['hang'])
    await observe([1])
    await vi.waitFor(() => expect(cli.seen).toHaveLength(1), wait)
    await observe([1, 2])
    expect(engine.snapshot().deliveries.map(({ status }) => status)).toEqual(['running', 'queued'])
    expect(cli.alive()).toBe(1)
    await engine.control({ id: engine.snapshot().deliveries[0]!.id, action: 'stop' })
    await reaches({ status: 'canceled' })
    await reaches({ status: 'completed' }, 1)
    expect(cli.alive()).toBe(0)
  })

  it('trägt eine Frage an den Menschen und eine Weitergabe unverändert weiter', async () => {
    const question = { kind: 'request_human', body: 'Darf ich?' }
    const handover = { kind: 'delegate', target: 'agent:' + names[1], body: 'Bitte prüfen' }
    const { answers, observe, reaches } = await build([question, handover])
    await observe([1])
    await reaches({ status: 'completed' })
    await observe([1, 2])
    await reaches({ status: 'completed' }, 1)
    expect(answers.map(({ decision }) => decision)).toEqual([question, handover])
  })

  it.runIf(provider.denies)(
    'fragt nach einer abgelehnten Berechtigung den Menschen und wiederholt nichts von selbst',
    async () => {
      const { cli, answers, observe, reaches } = await build(['permission'])
      await observe([1])
      await reaches({ status: 'awaiting_approval', reason: 'permission-required' })
      expect(answers.map(({ decision }) => decision.kind)).toEqual(['request_human'])
      expect(cli.seen).toHaveLength(1)
    }
  )

  it.each<[ModelStep, string, DeliveryReason]>([
    ['rate-limited', 'failed', 'rate-limited'],
    ['signed-out', 'failed', 'signed-out'],
    ['crash', 'uncertain', 'unclear'],
    [{ kind: 'reply' }, 'failed', 'invalid-result']
  ])('%o endet als %s mit dem Grund %s', async (step, status, reason) => {
    const { cli, answers, observe, reaches } = await build([step])
    await observe([1])
    await reaches({ status, reason })
    expect(answers).toEqual([])
    expect(cli.seen).toHaveLength(1)
    expect(cli.alive()).toBe(0)
  })

  it.runIf(!provider.account)('hält die Sperre eines fremden Kontos nicht für die eigene', async () => {
    const accounts = { of: () => undefined, stopIn: () => undefined, hold: async () => locked }
    const { observe, reaches } = await build([], { accounts })
    await observe([1])
    await reaches({ status: 'completed' })
  })

  it.runIf(provider.account)('hält eine Sperre des Kontos ein und startet, wenn sie endet', async () => {
    let hold: AccountHold | undefined = locked
    const accounts = { of: () => undefined, stopIn: () => undefined, hold: async () => hold }
    const { cli, engine, observe, reaches } = await build([], { accounts })
    await observe([1])
    await reaches({ status: 'blocked', reason: 'rate-limited' })
    expect(cli.seen).toEqual([])
    hold = undefined
    await engine.refresh()
    await observe([1])
    await reaches({ status: 'completed' })
  })

  it('startet nach einem Neustart keinen laufenden Auftrag noch einmal', async () => {
    const { cli, engine, observe, reaches, start } = await build(['hang'])
    await observe([1])
    await vi.waitFor(() => expect(cli.seen).toHaveLength(1), wait)
    await engine.close()
    expect(cli.alive()).toBe(0)
    const again = await start()
    await observe([1], again)
    // Die Session steht schon im Journal, auch wenn der Anbieter ihre ID erst beim Start vergibt.
    const { sessionId } = cli.seen[0]!
    await reaches({ status: 'uncertain', reason: 'interrupted', sessionId }, 0, again)
    expect(cli.seen).toHaveLength(1)
  })
})
