import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, expect } from 'vitest'
import * as v from 'valibot'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { inboxSnapshotSchema } from '@src/shared/agent-inbox/model'
import { isRecord } from '@src/shared/util/as-object'
import { createAppData } from '@src/main/adapters/app-data'
import { inboxHost, newInboxIdentity } from '@src/main/adapters/app-data/inbox-host'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxCoordinator,
  createInboxThreadWriter,
  createInboxClaims,
  createInboxAccess,
  createInboxMcp,
  createManagedInbox,
  createInboxDispatch,
  postFromInbox
} from '@src/main/agent-inbox'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import type { InboxConnection } from '@src/main/ports/inbox-host'
import { fixtureRuntime } from './delivery-fixture'

// Gemeinsamer Aufbau der Inbox-Wege (interoperability.*.test.ts), geteilt für einen kürzeren kritischen Pfad (infrastructure/24).

export const builder = 'agent:builder',
  reviewer = 'agent:reviewer'
const owner = 'human:owner'
export function item(result: unknown) {
  if (!isRecord(result) || !isRecord(result['value'])) throw new Error('Bestätigung fehlt ' + JSON.stringify(result))
  return result['value']
}

async function setup(root: AbsolutePath) {
  const file = (...names: string[]) => absolutePath(join(root, 'Daten', ...names))
  const profiles = join(root, '.minimap', 'agents')
  await mkdir(profiles, { recursive: true })
  for (const [name, provider, activation, target] of [
    ['builder', 'mailbox', 'mailbox', reviewer],
    ['reviewer', 'claude-code', 'addressed', builder + ', agent:tester'],
    ['tester', 'mailbox', 'mailbox', reviewer]
  ] as const) {
    const text = [
      '---',
      'schema_version: 2',
      'id: ' + name,
      'name: ' + name,
      'provider: ' + provider,
      'activation: ' + activation,
      'allowed_targets: [human:owner, ' + target + ']',
      'capability_profile: read-only',
      '---',
      'Testrolle'
    ].join('\n')
    await writeFile(join(profiles, name + '.md'), text)
  }
  const host = inboxHost(file)
  const writer = createInboxThreadWriter(files)
  const coordinator = createInboxCoordinator({
    host,
    desktop: true,
    files,
    // Das temporäre Projekt hat kein Git. Der Zustand der übergeordneten
    // Ordner des Rechners spielt in diesen Postfachfällen keine Rolle.
    gitFiles: { kind: async () => undefined, readText: async () => undefined },
    writer,
    listWorktrees: async () => ({ reason: 'missing' })
  })
  const claims = createInboxClaims(coordinator)
  const data = jsonInbox(createAppData(file))
  const access = createInboxAccess(data, coordinator)
  const binding = await coordinator.resolve(root)
  if ('reason' in binding) throw new Error(binding.reason)
  const roles = await access.roles.review(files, root, binding.value.id, () => true)
  if ('reason' in roles) throw new Error(roles.reason)
  for (const { after, token } of roles.value)
    expect(
      await access.roles.review(files, root, binding.value.id, () => true, {
        id: after.profile.id,
        token,
        includeOpen: true
      })
    ).toHaveProperty('value')
  const parts = { coordinator, claims, access, files, data }
  const managed = createManagedInbox({ ...parts, issue: host.issueTurn!, lease: async (_, work) => work() })
  const dispatch = createInboxDispatch(coordinator, claims, access, files)
  coordinator.onCommand(createInboxMcp({ ...parts, managed, desktop: true }).handle)
  const scan = createInboxScanner(files, root)
  async function inventory() {
    const content = await scan()
    const threads = content.threads.map((t) => ({ ...t, messages: t.messages.map((m) => ({ ...m, isNew: true })) }))
    return v.parse(inboxSnapshotSchema, { ...content, threads, baseline: 1, revision: 1, checkout: null })
  }
  async function publish(to: string[], body: string, threadId?: string, continuation?: 'all' | 'first' | 'none') {
    const snapshot = await inventory()
    const message = {
      to,
      body,
      kind: 'assignment' as const,
      references: [],
      expectsResponse: to.length === 1,
      continuation,
      idempotencyKey: randomUUID()
    }
    const command = threadId
      ? { ...message, threadId }
      : { ...message, title: 'Zusammenarbeit', mode: 'addressed' as const }
    const result = await postFromInbox({ context: root, snapshot, coordinator, writer, live: () => true }, command)
    if ('reason' in result) throw new Error(result.reason)
    return result.id
  }
  const connections: InboxConnection[] = []
  const identity = newInboxIdentity()
  async function connect(key = identity) {
    const result = await coordinator.connect(root, key)
    if ('reason' in result) throw new Error(result.reason)
    const connection = result.value
    connections.push(connection)
    return (name: string, args: unknown = {}) => connection.request({ name, arguments: args })
  }
  const call = await connect()
  const request = {
    name: 'Build',
    agent_id: 'builder',
    rights: ['read', 'send', 'activate', 'claim', 'continue'],
    targets: [reviewer, owner],
    idempotency_key: 'zugang'
  }
  expect(await call('register_agent', request)).toMatchObject({ value: { state: 'pending' } })
  const list = await access.review(root, () => true)
  if ('reason' in list) throw new Error(list.reason)
  const generation = list.value.grants[0]!.generation
  expect(await access.review(root, () => true, { kind: 'always', generation })).toHaveProperty('value')

  async function letter(body: string) {
    const rows = item(await call('list_messages'))['items']
    if (!Array.isArray(rows)) throw new Error('Kein Postfach')
    const hit = rows.find((row) => isRecord(row) && row['body'] === body)
    if (!isRecord(hit)) throw new Error('Nachricht fehlt')
    return hit
  }
  async function tester() {
    const send = await connect(newInboxIdentity())
    expect(await send('register_agent', { ...request, name: 'Test', agent_id: 'tester' })).toMatchObject({
      value: { state: 'pending' }
    })
    const review = await access.review(root, () => true)
    if ('reason' in review) throw new Error(review.reason)
    const current = review.value.grants.find((row) => row.requested.actor === 'agent:tester')!
    expect(await access.review(root, () => true, { kind: 'always', generation: current.generation })).toHaveProperty(
      'value'
    )
    return send
  }
  let engine: DeliveryEngine | undefined
  const starts: string[] = []
  async function observe(multiple = false) {
    if (!engine) {
      const journal = await loadDeliveryJournal(coordinator.openDelivery, root)
      if ('reason' in journal) throw new Error(journal.reason)
      const runtime = fixtureRuntime({
        async *startTurn(input) {
          starts.push(input.runId)
          if (starts.length === 1 && multiple)
            yield {
              kind: 'result',
              decision: { kind: 'delegate', targets: [builder, 'agent:tester'], body: 'Parallel prüfen' }
            }
          else if (starts.length === 1)
            yield { kind: 'result', decision: { kind: 'delegate', target: builder, body: 'Artefakt bauen' } }
          else yield { kind: 'result', decision: { kind: 'reply', body: 'Ergebnis geprüft' } }
        }
      })
      engine = new DeliveryEngine(root, journal, { ...runtime, dispatch, managed, now: Date.now }, () => {})
      await engine.initialize()
      engine.resume()
    }
    await engine.observe(await inventory())
    return engine
  }

  return {
    inventory,
    tester,
    observe,
    starts,
    publish,
    claims,
    coordinator,
    call,
    letter,
    connect,
    disconnect: () => connections.at(-1)?.close(),
    async close() {
      for (const connection of connections) connection.close()
      await engine?.close()
      await coordinator.dispose()
    }
  }
}

type InteropApp = Awaited<ReturnType<typeof setup>>

/** Je Fall ein frisches Projekt mit isoliertem Profil; Aufbau und Abbau mit je 30 s Frist. */
export function useInteropApp(): { readonly root: AbsolutePath; readonly app: InteropApp } {
  let root: AbsolutePath | undefined
  let app: InteropApp | undefined
  beforeEach(async () => {
    root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'inbox-interop-'))))
    app = await setup(root)
  }, 30000)
  afterEach(async () => {
    await app?.close()
    if (root) await rm(root, { recursive: true, force: true })
  }, 30000)
  return {
    get root() {
      return root!
    },
    get app() {
      return app!
    }
  }
}
