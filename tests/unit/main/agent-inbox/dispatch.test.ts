import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, realpath, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { inboxSnapshotSchema } from '@src/shared/agent-inbox/model'
import * as v from 'valibot'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import {
  createInboxReadModel,
  createInboxCoordinator,
  createInboxThreadWriter,
  createInboxClaims,
  createInboxDispatch,
  type InboxCoordinator,
  type InboxClaims
} from '@src/main/agent-inbox'
import { createInboxMcp, createInboxAccess, createManagedInbox } from '@src/main/agent-inbox'
import { issueManagedInboxIdentity, clientIdentity } from '@src/main/adapters/app-data/inbox-identity'
import { createAppData } from '@src/main/adapters/app-data'
import type { WatchEvent } from '@src/main/ports/file-watcher'
import type { InboxConnection } from '@src/main/ports/inbox-host'
import type { TurnInput } from '@src/shared/agent-provider'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { fixtureRuntime } from './delivery-fixture'

const live = async () => true
const target = 'agent:reviewer'
const owner = 'human:owner'
describe('Zustellung über den gemeinsamen Anspruch', () => {
  let root: AbsolutePath
  let coordinator: InboxCoordinator
  let claims: InboxClaims
  let inboxId: string
  let starts: string[]
  let engines: DeliveryEngine[]
  let trust: 'approval' | 'trusted' | 'verified'
  beforeEach(async () => {
    starts = []
    engines = []
    trust = 'approval'
    root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-dispatch-'))))
    await bind(false)
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
  })
  async function bind(repository: boolean) {
    const host = inboxHost((...names) => absolutePath(join(root, 'data', ...names)))
    coordinator = createInboxCoordinator({
      host,
      desktop: true,
      files,
      gitFiles,
      listWorktrees: async () =>
        repository
          ? { value: `worktree ${root}\nHEAD ${'a'.repeat(40)}\nbranch refs/heads/main\n\n` }
          : { reason: 'missing' },
      trackedInbox: async () => ({ value: '' }),
      writer: createInboxThreadWriter(files)
    })
    const entry = await coordinator.resolve(root)
    if ('reason' in entry) throw new Error(entry.reason)
    inboxId = entry.value.id
    claims = createInboxClaims(coordinator)
  }
  afterEach(async () => {
    for (const engine of engines) await engine.close()
    await coordinator.dispose()
    await rm(root, { recursive: true, force: true })
  })
  const authority = () =>
    createInboxAccess(jsonInbox(createAppData((...names) => absolutePath(join(root, 'data', ...names)))), coordinator)
      .roles
  const dispatch = () =>
    createInboxDispatch(
      coordinator,
      claims,
      {
        roles: authority(),
        classifyFile: () => ({ value: trust }),
        review: async () => ({ value: { trust, grants: [] } })
      },
      files
    )
  async function approveRole() {
    const roles = authority()
    const pending = await roles.review(files, root, inboxId, () => true)
    if ('reason' in pending) throw new Error('Rollen fehlen')
    for (const { after, token } of pending.value)
      expect(
        await roles.review(files, root, inboxId, () => true, { id: after.profile.id, token, includeOpen: true })
      ).toHaveProperty('value')
  }
  async function profile(provider = 'claude-code', activation = 'addressed', approve = true) {
    await writeFile(
      join(root, '.minimap', 'agents', 'reviewer.md'),
      `---\nschema_version: 2\nid: reviewer\nname: Prüfung\nprovider: ${provider}\nactivation: ${activation}\ncapability_profile: read-only\nallowed_targets: [human:owner]\n---\nPrüfe.\n`
    )
    if (approve) await approveRole()
  }
  async function publish(expectsResponse = true) {
    const result = await coordinator.publish(
      root,
      {
        actor: owner,
        inboxId,
        to: [target],
        idempotencyKey: randomUUID(),
        body: 'Prüfen',
        kind: 'assignment',
        expectsResponse,
        references: []
      },
      live
    )
    if ('reason' in result) throw new Error(result.reason)
    return result
  }
  async function takeExternally() {
    const offered = await dispatch().offer(root)
    if ('reason' in offered || !offered.value[0]) throw new Error('Zustellung fehlt')
    const { deliveryId, revision } = offered.value[0]
    const common = { deliveryId, actor: target, holder: 'kunde' }
    const reserved = await claims.reserve(
      root,
      { ...common, expectedRevision: revision, via: 'mailbox', leaseMs: 60000, idempotencyKey: 'extern' },
      live
    )
    if ('reason' in reserved || !reserved.value.claimId) throw new Error('Anspruch fehlt')
    return { ...common, claimId: reserved.value.claimId }
  }
  async function engine(inspect?: (input: TurnInput, signal: AbortSignal) => Promise<void>, busy = false) {
    const journal = await loadDeliveryJournal(coordinator.openDelivery, root)
    if ('reason' in journal) throw new Error(journal.reason)
    const runtime = fixtureRuntime({
      async *startTurn(input, signal) {
        starts.push(input.runId)
        await inspect?.(input, signal)
        if (signal.aborted) yield { kind: 'failure', reason: 'canceled' }
        else yield { kind: 'result', decision: { kind: 'reply', body: 'Geprüft' } }
      }
    })
    const file = (...names: string[]) => absolutePath(join(root, 'data', ...names))
    const data = jsonInbox(createAppData(file))
    const access = createInboxAccess(data, coordinator)
    const managed = createManagedInbox({
      coordinator,
      claims,
      access,
      files,
      data,
      async issue(id, until) {
        const result = await issueManagedInboxIdentity(file, id, until)
        return 'reason' in result
          ? result
          : { value: { ...result.value, command: absolutePath(join(root, 'minimap-inbox')) } }
      },
      lease: async (_, work) => (busy ? undefined : work())
    })
    coordinator.onCommand(createInboxMcp({ coordinator, access, claims, files, data, managed }).handle)
    const service = new DeliveryEngine(
      root,
      journal,
      { ...runtime, managed, dispatch: dispatch(), now: Date.now },
      () => {}
    )
    engines.push(service)
    await service.initialize()
    service.resume()
    return service
  }
  async function observe(service: DeliveryEngine, checkout: string | null = null) {
    const scan = await createInboxScanner(files, root)()
    const threads = scan.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.map((message) => ({ ...message, isNew: true }))
    }))
    await service.observe(v.parse(inboxSnapshotSchema, { ...scan, revision: 1, baseline: 1, threads, checkout }))
  }

  it('liest passive Chats nur beim betroffenen Dateiereignis und prüft beim nächsten Auftrag erneut', async () => {
    const existing = await publish(false)
    const other = await publish(false)
    const service = await engine()
    let changed: ((event: WatchEvent) => void) | undefined
    const read = vi.spyOn(files, 'readText')
    const count = (id: string) => read.mock.calls.filter(([, entry]) => entry.endsWith('/' + id + '.md')).length
    const tasks: Promise<unknown>[] = []
    // Das erste ready und die erste Branchabfrage planen denselben Nachlauf.
    // Bis zur Dateimeldung darf dieser die neue Datei nicht vorab einlesen.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const model = createInboxReadModel({
      files,
      reconcile: (...args) => {
        const task = coordinator.scan(...args)
        tasks.push(task)
        return task
      },
      branchOf: async () => null,
      watcher: {
        watch(_root, _rule, on) {
          changed = on
          on({ kind: 'ready' })
          return { close() {} }
        }
      },
      log: { error: vi.fn() }
    })
    try {
      const view = model.subscribe(root, () => {})
      const initial = await view.read()
      await Promise.all(tasks)
      await service.observe(initial)
      await service.refresh()
      expect(initial.threads).toHaveLength(2)
      expect(count(existing.messageId)).toBe(1)
      expect(count(other.messageId)).toBe(1)
      const next = await publish(false)
      // Der gemeldete Stand, ohne zu fragen: Wer liest, bekäme den Stand der Platte (suche/03).
      expect(model.current(root)?.threads).toHaveLength(2)
      read.mockClear()
      changed?.({ kind: 'touched', path: join(root, '.minimap', 'chats', next.threadId, next.messageId + '.md') })
      await vi.advanceTimersToNextTimerAsync()
      await vi.waitFor(async () => expect((await view.read()).threads).toHaveLength(3), { timeout: 5000 })
      await Promise.all(tasks)
      await service.observe(await view.read())
      expect(count(other.messageId)).toBe(0)
      expect(count(next.messageId)).toBe(1)
      read.mockClear()
      expect(await dispatch().offer(root)).toEqual({ value: [] })
      expect(count(other.messageId)).toBe(1)
      expect(starts).toEqual([])
    } finally {
      read.mockRestore()
      model.dispose()
      vi.useRealTimers()
    }
  }, 30000)

  it('behält den bestätigten Stopp beim erneuten Abgleich und verweigert Wiederholung im selben Anspruch', async () => {
    await profile()
    await publish()
    const service = await engine(
      async (_input, signal) =>
        new Promise<void>((resolve) => {
          if (signal.aborted) resolve()
          else signal.addEventListener('abort', () => resolve(), { once: true })
        })
    )
    await observe(service)
    await vi.waitFor(() => expect(starts).toHaveLength(1), { timeout: 10000 })
    const row = service.snapshot().deliveries[0]!
    expect(await service.control({ id: row.id, action: 'stop' })).toEqual({ ok: true })
    await vi.waitFor(() => expect(service.snapshot().deliveries[0]?.status).toBe('canceled'), { timeout: 10000 })
    await observe(service)
    expect(service.snapshot().deliveries[0]).toMatchObject({ status: 'canceled', reason: 'canceled', attempt: 1 })
    expect(await service.control({ id: row.id, action: 'retry' })).toEqual({ reason: 'invalid-transition' })
    expect(starts).toHaveLength(1)
  }, 45000)
  it('sperrt den geprüften Auftrag bei Rollenänderung bis zur neuen Zustimmung', async () => {
    await profile('claude-code', 'manual')
    await publish()
    const service = await engine()
    await observe(service)
    expect(starts).toEqual([])
    await profile('claude-code', 'addressed', false)
    await observe(service)
    expect(service.snapshot().deliveries[0]).toMatchObject({ status: 'blocked', reason: 'unauthorized' })
    expect(starts).toEqual([])
    const pending = await authority().review(files, root, inboxId, () => true)
    if (!('value' in pending) || !pending.value[0]) throw new Error('Rollenprüfung fehlt')
    const { token } = pending.value[0]
    expect(pending.value[0]).toMatchObject({
      before: { profile: { activation: 'manual' } },
      after: { profile: { activation: 'addressed' } }
    })
    const path = join(root, '.minimap', 'agents', 'reviewer.md')
    await writeFile(path, (await readFile(path, 'utf8')).replace('Prüfe.', 'Andere Aufgabe.'))
    expect(
      await authority().review(files, root, inboxId, () => true, { id: 'reviewer', token, includeOpen: true })
    ).toHaveProperty('reason', 'changed')
    await observe(service)
    expect(starts).toEqual([])
    await approveRole()
    await observe(service)
    await vi.waitFor(() => expect(starts).toHaveLength(1), { timeout: 10000 })
  }, 45000)
  it('startet im Git-Stamm mit bestätigtem Commit trotz symbolischem HEAD im V1-Lesemodell', async () => {
    await coordinator.dispose()
    await rm(join(root, 'data'), { recursive: true })
    await mkdir(join(root, '.git'))
    await writeFile(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    await bind(true)
    await profile()
    await publish()
    const service = await engine()
    await observe(service, 'ref: refs/heads/main')
    await vi.waitFor(() => expect(service.snapshot().deliveries[0]?.status).toBe('completed'), { timeout: 10000 })
    expect(starts).toHaveLength(1)
  }, 45000)
  it(
    'bindet das MCP an Auftrag und laufende Freigabe und trennt Zwischenmeldung und Ergebnis',
    { timeout: 60000 },
    async () => {
      await profile()
      const post = await publish()
      const file = (...names: string[]) => absolutePath(join(root, 'data', ...names))
      let open: InboxConnection | undefined
      const reports: unknown[] = []
      const service = await engine(async (input) => {
        if (!input.managedMcp) throw new Error('Kein Auftrag')
        const identity = await clientIdentity(file, inboxId, undefined, input.managedMcp.handle)
        if ('reason' in identity) throw new Error('Kein temporärer Nachweis')
        reports.push(await clientIdentity(file, inboxId, undefined, input.managedMcp.handle))
        const connected = await coordinator.connect(root, identity.value)
        if ('reason' in connected) throw new Error('Keine Verbindung')
        open = connected.value
        const call = (name: string, args: unknown = {}) => connected.value.request({ name, arguments: args })
        reports.push(await call('get_inbox_info'))
        reports.push(await call('read_thread', { thread_id: randomUUID() }))
        reports.push(
          await call('register_agent', { name: 'Andere', targets: [], rights: ['read'], idempotency_key: 'other' })
        )
        const status = {
          thread_id: post.threadId,
          idempotency_key: 'hinweis',
          to: [owner],
          kind: 'status',
          body: 'In Prüfung'
        }
        reports.push(await call('send_message', { ...status, expects_response: true }))
        reports.push(await call('send_message', status))
        reports.push(await call('send_message', status))
      })
      try {
        await observe(service)
        await vi.waitFor(() => expect(service.snapshot().deliveries[0]?.status).toBe('completed'), { timeout: 45000 })
        expect(reports).toEqual([
          { reason: 'unavailable' },
          { value: expect.objectContaining({ actor: target, thread_id: post.threadId }) },
          { reason: 'unauthorized' },
          { reason: 'unauthorized' },
          { reason: 'unauthorized' },
          { value: expect.objectContaining({ published: true }) },
          { value: expect.objectContaining({ published: true }) }
        ])
        expect(reports[5]).toEqual(reports[6])
        const scan = await createInboxScanner(files, root)()
        expect(scan.threads[0]?.messages.map((m) => m.body)).toEqual(['Prüfen', 'In Prüfung', 'Geprüft'])
        expect(await open?.request({ name: 'get_inbox_info', arguments: {} })).toEqual({ reason: 'unauthorized' })
      } finally {
        open?.close()
      }
    }
  )
  it('startet bei belegter zentraler Schreibreservierung keinen weiteren Prozess', { timeout: 20000 }, async () => {
    await profile()
    await publish()
    const service = await engine(undefined, true)
    await observe(service)
    await vi.waitFor(() => expect(service.snapshot().deliveries[0]?.status).not.toBe('running'), { timeout: 15000 })
    expect(starts).toEqual([])
  })
  it('startet genau einmal, veröffentlicht das Ergebnis passiv und erkennt es nach Neustart', async () => {
    await profile()
    const post = await publish()
    const service = await engine()
    await observe(service)
    await vi.waitFor(() => expect(service.snapshot().deliveries[0]?.status).toBe('completed'), { timeout: 15000 })
    expect(starts).toHaveLength(1)
    const result = await claims.list(root)
    expect(result).toMatchObject({
      value: [{ state: 'completed', via: 'automatic', claimId: starts[0], resultId: expect.any(String) }]
    })
    const scan = await createInboxScanner(files, root)()
    expect(scan.threads[0]?.messages[1]).toMatchObject({
      replyTo: post.messageId,
      expectsResponse: false,
      body: 'Geprüft'
    })
    await engines.pop()!.close()
    await observe(await engine())
    expect(starts).toHaveLength(1)
  }, 30000)
  it('zeigt die Übernahme im externen Postfach, ohne eine Ausführung zu starten', async () => {
    await profile('mailbox')
    await publish()
    await takeExternally()
    const service = await engine()
    await observe(service)
    expect(service.snapshot().deliveries[0]).toMatchObject({ reason: 'claimed' })
    expect(starts).toEqual([])
  }, 30000)
  it('nennt den belegenden Auftrag und startet nach dessen Klärung von selbst', async () => {
    await profile()
    const { threadId, messageId } = await publish()
    const { claimId, ...common } = await takeExternally()
    const { deliveryId } = common
    expect(
      await claims.acknowledge(root, { ...common, claimId, phase: 'started', idempotencyKey: 'beginn' }, live)
    ).toHaveProperty('value')
    const second = await publish()
    const service = await engine()
    const waiting = () => service.snapshot().deliveries.find((row) => row.messageId === second.messageId)
    const blocked = { status: 'blocked', reason: 'recipient-busy', blockedBy: { threadId, messageId } }
    await observe(service)
    expect(waiting()).toMatchObject(blocked)
    claims = createInboxClaims(coordinator, () => Date.now() + 120_000)
    const lost = await claims.list(root)
    const row = 'value' in lost ? lost.value.find((item) => item.state === 'uncertain') : undefined
    expect(row?.deliveryId).toBe(deliveryId)
    await observe(service)
    expect(waiting()).toMatchObject(blocked)
    expect(starts).toEqual([])

    const action = { kind: 'resolve', confirmed: true, note: 'Beendet' } as const
    expect(await claims.decide(root, { deliveryId, revision: row!.revision, action }, live)).toHaveProperty('value')
    await observe(service)
    await vi.waitFor(() => expect(waiting()?.status).toBe('completed'), { timeout: 15000 })
    expect(waiting()?.blockedBy).toBeUndefined()
    expect(service.snapshot().deliveries.find((item) => item.id === deliveryId)?.reason).toBe('resolved')
    expect(starts).toHaveLength(1)
  }, 45000)
  it('verweigert den automatischen Start nach Übernahme und bei fehlender Antworterwartung', async () => {
    await profile()
    await publish(false)
    expect(await dispatch().offer(root)).toEqual({ value: [] })
    await publish()
    await takeExternally()
    const service = await engine()
    await observe(service)
    expect(service.snapshot().deliveries).toMatchObject([{ reason: 'claimed' }])
    expect(starts).toEqual([])
  }, 30000)
  it('fragt bei direkter Datei nach und beachtet die verschärfte Richtlinie vor dem Start', async () => {
    await profile()
    const post = await publish(false)
    const folder = join(root, '.minimap', 'chats', post.threadId)
    const text = await readFile(join(folder, post.messageId + '.md'), 'utf8')
    const id = randomUUID()
    await writeFile(
      join(folder, id + '.md'),
      text.replaceAll(post.messageId, id).replace('expects_response: false', 'expects_response: true')
    )
    const service = await engine()
    await observe(service)
    expect(service.snapshot().deliveries).toMatchObject([{ status: 'awaiting_approval', reason: 'file-approval' }])
    trust = 'verified'
    await service.control({ id: service.snapshot().deliveries[0]!.id, action: 'run' })
    expect(starts).toEqual([])
  }, 30000)
})
