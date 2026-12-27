/**
 * Ein Zusteller mit echtem Journal über der simulierten CLI eines Anbieters (agent-inbox/17). Damit läuft ein Ablauf im
 * selben Test gegen Claude Code und gegen Codex.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime, InboxAnswer } from '@src/main/agent-inbox/delivery-turn'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { absolutePath } from '@src/shared/brands'
import type { inboxProviders, ModelStep } from '@tests/fakes/provider-turns'
import { deliveryProgress, message, snapshot, uid } from './delivery-fixture'

export const wait = { timeout: 10_000, interval: 20 }

/** Im `describe` aufrufen: Ordner und Zusteller räumen sich nach jedem Test selbst auf. */
export function deliveryBench({ provider, bench }: (typeof inboxProviders)[number]) {
  let dir = ''
  const engines: DeliveryEngine[] = []
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'minimap-vertrag-'))
  })
  afterEach(async () => {
    await Promise.all(engines.splice(0).map((engine) => engine.close()))
    await rm(dir, { recursive: true, force: true })
  })

  /** `steps`: was das Modell je Turn tut; danach antwortet es nicht mehr mit Text, sondern mit `no_reply`. */
  return async function build(steps: ModelStep[], patch: Partial<DeliveryRuntime> = {}) {
    const cli = bench(() => steps.shift() ?? { kind: 'no_reply' })
    const answers: InboxAnswer[] = []
    async function start() {
      const root = absolutePath(join(dir, 'projekt'))
      const journal = await loadDeliveryJournal(
        inboxJournal((...parts) => absolutePath(join(dir, ...parts))),
        root
      )
      if ('reason' in journal) throw new Error(journal.reason)
      let next = 1_000 + journal.deliveries.size * 1_000
      const agent = { authStatus: async () => 'signed-in' as const, turns: cli.turns }
      const runtime: DeliveryRuntime = {
        now: Date.now,
        uuid: () => uid(next++),
        provider: agent,
        providerFor: (kind) => (kind === provider ? agent : undefined),
        writeAnswer: async (_root, answer) => {
          answers.push(answer)
          return { ok: true }
        },
        ...patch
      }
      const engine = new DeliveryEngine(root, journal, runtime, deliveryProgress().publish)
      engines.push(engine)
      await engine.initialize()
      engine.resume()
      return engine
    }
    const engine = await start()
    const post = (messages: InboxMessage[], live = engine) => {
      const base = snapshot(messages)
      return live.observe({ ...base, profiles: base.profiles.map((profile) => ({ ...profile, provider })) })
    }
    const observe = (numbers: number[], live = engine) =>
      post(
        numbers.map((number) => message(number)),
        live
      )
    const reaches = (expected: object, index = 0, live = engine) =>
      vi.waitFor(() => expect(live.snapshot().deliveries[index]).toMatchObject(expected), wait)
    const states = (live = engine) =>
      live.snapshot().deliveries.map(({ status, reason }) => (reason ? status + ':' + reason : status))
    return { cli, engine, answers, post, observe, reaches, states, start }
  }
}
