import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import type { AccountHold } from '@src/main/ports/unattended-account'
import { issueManagedInboxIdentity } from '@src/main/adapters/app-data/inbox-identity'
import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxAccess,
  createInboxDispatch,
  createInboxMcp,
  createManagedInbox,
  inboxBundling
} from '@src/main/agent-inbox'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { inboxSnapshotSchema } from '@src/shared/agent-inbox/model'
import { absolutePath } from '@src/shared/brands'
import { inboxProviders, type ModelStep, type ProviderBench } from '@tests/fakes/provider-turns'
import { accepted, actor, claimsBench, live, owner, type ClaimsBench } from './claims.testutil'
import { fixtureRuntime } from './delivery-fixture'

const minute = 60_000

describe.each(inboxProviders)('Bündel über den gemeinsamen Anspruch mit $provider', (entry) => {
  const { provider, bench: cliOf, account } = entry
  let bench: ClaimsBench
  let cli: ProviderBench
  let service: DeliveryEngine
  let now: number
  let step: ModelStep
  const limit: { now?: AccountHold | undefined } = {}
  /** Belegt wie die Inbox selbst, ohne dass ihr Journal davon erfährt: der Stand nach einem Absturz dazwischen. */
  let begin: () => ReturnType<ReturnType<typeof createInboxDispatch>['begin']>
  beforeEach(async () => {
    limit.now = undefined
    bench = await claimsBench()
    step = { kind: 'reply', body: 'Beides geprüft' }
    cli = cliOf(() => step)
    now = Date.now()
    bench.clock.now = now
  })
  afterEach(async () => {
    await service.close()
    await bench.dispose()
  })

  async function post(body: string, threadId?: string) {
    const result = await bench.coordinator.publish(
      bench.context,
      {
        ...{ inboxId: bench.inboxId, actor: owner, to: [actor], body, threadId },
        ...{ idempotencyKey: randomUUID(), kind: 'assignment', expectsResponse: true, references: [] }
      },
      live
    )
    if ('reason' in result) throw new Error(result.reason)
    return result
  }

  async function open(activation = 'addressed') {
    const { context, coordinator, inboxId } = bench
    const file = (...names: string[]) => absolutePath(join(context, 'data', ...names))
    const data = jsonInbox(createAppData(file))
    const access = createInboxAccess(data, coordinator)
    const agents = join(context, '.minimap', 'agents')
    await mkdir(agents, { recursive: true })
    await writeFile(
      join(agents, 'reviewer.md'),
      `---\nschema_version: 2\nid: reviewer\nname: Prüfung\nprovider: ${provider}\nactivation: ${activation}\n` +
        'capability_profile: read-only\nallowed_targets: [human:owner]\n---\nPrüfe.\n'
    )
    const pending = accepted(await access.roles.review(files, context, inboxId, () => true))
    for (const { after, token } of pending)
      accepted(
        await access.roles.review(files, context, inboxId, () => true, {
          ...{ id: after.profile.id, token, includeOpen: true }
        })
      )
    const claims = bench.claims()
    const managed = createManagedInbox({
      ...{ coordinator, claims, access, files, data },
      async issue(id, until) {
        const identity = accepted(await issueManagedInboxIdentity(file, id, until))
        return { value: { ...identity, command: absolutePath(join(context, 'minimap-inbox')) } }
      },
      lease: async (_, work) => work()
    })
    coordinator.onCommand(createInboxMcp({ coordinator, access, claims, files, data, managed }).handle)
    const policy = {
      roles: access.roles,
      classifyFile: () => ({ value: 'verified' as const }),
      review: async () => ({ value: { trust: 'verified' as const, grants: [] } })
    }
    const journal = accepted({ value: await loadDeliveryJournal(coordinator.openDelivery, context) })
    if ('reason' in journal) throw new Error(journal.reason)
    const runtime = fixtureRuntime(cli.turns)
    const accounts = { of: () => undefined, stopIn: () => undefined, hold: async () => limit.now }
    const dispatch = createInboxDispatch(coordinator, claims, policy, files)
    begin = () => dispatch.begin(context, [...journal.deliveries.values()], now + minute, () => true)
    service = new DeliveryEngine(
      context,
      journal,
      { ...runtime, accounts, uuid: randomUUID, managed, dispatch, bundling: inboxBundling, now: () => now },
      () => {}
    )
    await service.initialize()
    service.resume()
  }
  async function observe() {
    const scan = await createInboxScanner(files, bench.context)()
    const threads = scan.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.map((message) => ({ ...message, isNew: true }))
    }))
    await service.observe(v.parse(inboxSnapshotSchema, { ...scan, revision: 1, baseline: 1, threads, checkout: null }))
  }
  const pass = (ms: number) => {
    now += ms
    bench.clock.now = now
    return observe()
  }
  const settled = (status: string) =>
    vi.waitFor(() => expect(service.snapshot().deliveries.map((row) => row.status)).toEqual([status, status]), 15_000)

  it('startet einmal, antwortet einmal und schließt beide Zustellungen im gemeinsamen Protokoll ab', async () => {
    const first = await post('Erstens')
    const second = await post('Zweitens', first.threadId)
    await open()
    await observe()
    expect(cli.seen).toHaveLength(0)
    await pass(20_000)
    await settled('completed')
    expect(cli.seen).toHaveLength(1)
    expect(cli.seen[0]?.text).toContain('Erstens')
    const claims = accepted(await bench.claims().list(bench.context))
    const lead = claims.find(({ messageId }) => messageId === second.messageId)
    const member = claims.find(({ messageId }) => messageId === first.messageId)
    expect(lead).toMatchObject({ state: 'completed', via: 'automatic', resultId: expect.any(String) })
    expect(member).toMatchObject({ state: 'completed', claimId: lead?.claimId, bundle: lead?.deliveryId })
    const scan = await createInboxScanner(files, bench.context)()
    const replies = scan.threads[0]?.messages.filter(({ from }) => from === actor)
    expect(replies).toMatchObject([{ id: lead?.resultId, replyTo: second.messageId, to: [owner] }])
    await service.close()
    await open()
    await pass(60_000)
    expect(cli.seen).toHaveLength(1)
  }, 60_000)

  it('lässt eine Nachricht zurück, deren Datei sich vor dem Start geändert hat, ohne das übrige Bündel', async () => {
    const first = await post('Erstens')
    await post('Zweitens', first.threadId)
    await open()
    await observe()
    const path = join(bench.context, '.minimap', 'chats', first.threadId, first.messageId + '.md')
    await writeFile(path, (await readFile(path, 'utf8')).replace('Erstens', 'Geändert'))
    now += 20_000
    bench.clock.now = now
    await service.refresh()
    await vi.waitFor(() => expect(service.snapshot().deliveries[1]?.status).toBe('completed'), 15_000)
    expect(cli.seen).toHaveLength(1)
    expect(service.snapshot().deliveries[0]).toMatchObject({ attempt: 0 })
  }, 60_000)

  it('startet nach einem Absturz zwischen Protokoll und Journal nicht noch einmal; der Ausgang ist unklar', async () => {
    const first = await post('Erstens')
    await post('Zweitens', first.threadId)
    await open()
    await observe()
    await service.close()
    expect((await begin())?.ids.size).toBe(2)
    expect(service.snapshot().deliveries.map(({ status }) => status)).toEqual(['queued', 'queued'])
    await open()
    await pass(20_000)
    expect(cli.seen).toHaveLength(0)
    await pass(minute)
    await settled('uncertain')
    await pass(minute)
    expect(cli.seen).toHaveLength(0)
  }, 60_000)

  it('gibt einen vor dem Start abgestürzten Anspruch nach seiner Frist frei und stellt das Bündel einmal zu', async () => {
    const first = await post('Erstens')
    await post('Zweitens', first.threadId)
    await open()
    await observe()
    await service.close()
    const [member, lead] = service.snapshot().deliveries.map(({ id }) => id)
    const rows = accepted(await bench.claims().list(bench.context))
    const revisionOf = (id?: string) => rows.find(({ deliveryId }) => deliveryId === id)!.revision
    accepted(
      await bench.claims().reserve(
        bench.context,
        {
          ...{ actor, via: 'automatic', leaseMs: minute, idempotencyKey: 'absturz', deliveryId: lead! },
          expectedRevision: revisionOf(lead),
          members: [{ deliveryId: member!, expectedRevision: revisionOf(member) }]
        },
        live
      )
    )
    await open()
    await pass(20_000)
    expect(cli.seen).toHaveLength(0)
    await pass(minute)
    await pass(20_000)
    await settled('completed')
    expect(cli.seen).toHaveLength(1)
    expect(cli.seen[0]?.text).toContain('Erstens')
  }, 60_000)

  const states = () =>
    service.snapshot().deliveries.map(({ status, reason }) => (reason ? `${status}:${reason}` : status))
  const act = (action: 'run' | 'retry' | 'cancel') =>
    service.control({ id: service.snapshot().deliveries[0]!.id, action })
  const refused = { reason: 'invalid-transition' }

  it.runIf(account)(
    'führt am Limit ohne Zeitpunkt auf Wunsch einmal aus und nimmt die übrigen mit',
    async () => {
      limit.now = { reason: 'rate-limited', open: true }
      const first = await post('Erstens')
      await post('Zweitens', first.threadId)
      await open()
      await observe()
      expect(await act('retry')).toEqual(refused)
      await pass(20_000)
      await vi.waitFor(() => expect(states()).toEqual(['blocked:rate-limited', 'blocked:rate-limited']), 15_000)
      expect(await act('cancel')).toEqual(refused)
      expect(cli.seen).toHaveLength(0)
      expect(await act('retry')).toEqual({ ok: true })
      await settled('completed')
      expect(await act('retry')).toEqual(refused)
      await pass(minute)
      expect(cli.seen).toHaveLength(1)
      const claims = accepted(await bench.claims().list(bench.context))
      expect(new Set(claims.map(({ claimId }) => claimId)).size).toBe(1)
    },
    60_000
  )

  it.runIf(account)(
    'umgeht mit dem erneuten Versuch weder die Freigabe noch einen gescheiterten Anspruch',
    async () => {
      limit.now = { reason: 'rate-limited', open: true }
      step = 'rate-limited'
      await post('Erstens')
      await open('manual')
      await observe()
      expect(states()).toEqual(['awaiting_approval:manual'])
      expect(await act('retry')).toEqual(refused)
      expect(await act('run')).toEqual({ ok: true })
      await vi.waitFor(() => expect(states()).toEqual(['blocked:rate-limited']), 15_000)
      expect(cli.seen).toHaveLength(0)
      expect(await act('retry')).toEqual({ ok: true })
      await vi.waitFor(() => expect(states()).toEqual(['failed:rate-limited']), 15_000)
      expect(await act('retry')).toEqual(refused)
      expect(cli.seen).toHaveLength(1)
    },
    60_000
  )

  it('beendet mit einer Kette nur deren Auftrag; der andere bleibt sichtbar mit dem Grund der Unterbrechung', async () => {
    step = 'hang'
    const first = await post('Erstens')
    await post('Zweitens', first.threadId)
    await open()
    await observe()
    await pass(20_000)
    await vi.waitFor(() => expect(cli.seen).toHaveLength(1), 15_000)
    const [ended] = service.snapshot().deliveries
    await service.manage({ action: 'end', correlationId: ended!.correlationId! })
    const states = () => service.snapshot().deliveries.map(({ status, reason }) => [status, reason])
    await vi.waitFor(() => expect(states()[0]).toEqual(['canceled', 'canceled']), 15_000)
    // Der gemeinsame Anspruch ist beendet, darum heißt der Stand nach dem Abgleich „fehlgeschlagen“.
    for (const _ of [1, 2]) {
      await pass(1_000)
      expect(states()).toEqual([
        ['canceled', 'canceled'],
        ['failed', 'interrupted']
      ])
    }
  }, 60_000)
})
