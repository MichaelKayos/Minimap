// Die Steuerung einer Zustellung von außen: „Erneut ausführen“ und die Trennung zwischen den
// Ordnern zweier Fenster. Früher E2E (alter Fall 42-agent-inbox-zustellung, 45-agent-inbox-haertung),
// nach unten gezogen mit testing/50.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { createInboxDelivery } from '@src/main/agent-inbox/delivery-service'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { fixtureRuntime, message, noReply, snapshot } from './delivery-fixture'

const root = absolutePath(join(tmpdir(), 'minimap-umgebung'))
const other = absolutePath(join(tmpdir(), 'minimap-andere-umgebung'))

describe('Zustellungen von außen steuern', () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'minimap-steuerung-'))
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  const journal = () => inboxJournal((...names) => absolutePath(join(dir, ...names)))

  it('wiederholt eine gescheiterte Zustellung erst auf Wunsch, in derselben Session', async () => {
    const turns: TurnInput[] = []
    const runtime = fixtureRuntime({
      async *startTurn(input) {
        turns.push(input)
        // Nur eine begonnene Session lässt sich wiederholen; ohne sie beginnt der nächste Versuch neu (agent-inbox/17).
        yield { kind: 'session-bound', sessionId: input.session.id }
        if (turns.length === 1) yield { kind: 'failure', reason: 'offline' }
        else yield noReply
      }
    })
    const loaded = await loadDeliveryJournal(journal(), root)
    if ('reason' in loaded) throw new Error(loaded.reason)
    const engine = new DeliveryEngine(root, loaded, runtime, () => undefined)
    try {
      await engine.initialize()
      engine.resume()
      await engine.observe(snapshot([message(1)]))
      await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('failed'))
      const [failed] = engine.snapshot().deliveries
      // Gescheitert bleibt gescheitert, bis jemand „Erneut ausführen“ wählt.
      await engine.observe(snapshot([message(1, { isNew: false })]))
      expect(turns).toHaveLength(1)

      expect(await engine.control({ id: failed?.id ?? '', action: 'retry' })).toEqual({ ok: true })
      await vi.waitFor(() =>
        expect(engine.snapshot().deliveries[0]).toMatchObject({ id: failed?.id, status: 'completed', attempt: 2 })
      )
      expect(engine.snapshot().deliveries[0]?.sessionId).toBe(failed?.sessionId)
      expect(turns.map(({ session }) => session.id)).toEqual([failed?.sessionId, failed?.sessionId])
    } finally {
      await engine.close()
    }
  })

  it('lässt die Zustellung eines Ordners aus dem Fenster eines anderen weder stoppen noch abbrechen', async () => {
    const delivery = createInboxDelivery({
      ...fixtureRuntime(),
      openJournal: journal(),
      watchInbox: (folder) => ({
        read: async () => snapshot(folder === root ? [message(1)] : []),
        dispose: vi.fn()
      }),
      log: { error: vi.fn() }
    })
    const own = delivery.subscribe(root, vi.fn())
    const foreign = delivery.subscribe(other, vi.fn())
    try {
      await vi.waitFor(async () => expect((await delivery.read(root)).deliveries[0]?.status).toBe('completed'))
      const [row] = (await delivery.read(root)).deliveries
      const id = row?.id ?? ''
      expect(await delivery.control(other, { id, action: 'cancel' })).toEqual({ reason: 'missing' })
      expect(await delivery.control(other, { id, action: 'stop' })).toEqual({ reason: 'missing' })
      expect((await delivery.read(other)).deliveries).toEqual([])
      expect((await delivery.read(root)).deliveries[0]).toMatchObject({ id, status: 'completed' })
    } finally {
      own.dispose()
      foreign.dispose()
      await delivery.shutdown()
    }
  })
})
