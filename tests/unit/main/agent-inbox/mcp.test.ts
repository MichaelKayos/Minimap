import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import type { FileWatcher } from '@src/main/ports/file-watcher'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdir, mkdtemp, realpath, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inboxHost, newInboxIdentity } from '@src/main/adapters/app-data/inbox-host'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxCoordinator,
  createInboxThreadWriter,
  createInboxAccess,
  createInboxClaims,
  createInboxMcp,
  inboxMcpTools,
  type InboxCoordinator,
  type InboxAccess
} from '@src/main/agent-inbox'
import type { InboxIdentity, InboxConnection } from '@src/main/ports/inbox-host'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { barrier, field, first, value, humanAssignment } from './mcp-fixture'
// Echte lokale Verbindungen, synchronisierte Journaldateien und mehrere vollständige Auftragsfolgen.
describe('Postfächer über das lokale Inbox-MCP', { timeout: 60000 }, () => {
  let root: AbsolutePath
  let coordinator: InboxCoordinator
  let access: InboxAccess
  const closeWatch = vi.fn()
  const watcher = { watch: vi.fn<FileWatcher['watch']>(() => ({ close: closeWatch })) }
  const connections: InboxConnection[] = []
  const builder = 'agent:builder',
    reviewer = 'agent:reviewer'
  const rights = ['read', 'send', 'create', 'delegate', 'activate', 'claim', 'continue']
  async function connect(identity: InboxIdentity = newInboxIdentity()) {
    const link = await coordinator.connect(root, identity)
    if ('reason' in link) throw new Error(link.reason)
    connections.push(link.value)
    return (name: string, args: unknown = {}) => link.value.request({ name, arguments: args })
  }
  const register = (agent: string, target: string) => ({
    agent_id: agent.slice(6),
    name: agent,
    idempotency_key: 'anmelden',
    rights,
    targets: [target, 'human:owner']
  })
  async function approve() {
    const review = await access.review(root, () => true)
    if ('reason' in review) throw new Error(review.reason)
    for (const grant of review.value.grants.filter((g) => g.state === 'pending')) {
      expect(await access.review(root, () => true, { kind: 'always', generation: grant.generation })).toHaveProperty(
        'value'
      )
    }
  }
  async function start(actor: string, target: string, key?: InboxIdentity) {
    const call = await connect(key)
    expect(await call('register_agent', register(actor, target))).toMatchObject({ value: { state: 'pending' } })
    await approve()
    return call
  }
  beforeEach(async () => {
    watcher.watch.mockClear()
    closeWatch.mockClear()
    root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'inbox-mcp-'))))
    const profile = join(root, '.minimap', 'agents')
    await mkdir(profile, { recursive: true })
    for (const [id, target] of [
      ['builder', 'reviewer'],
      ['reviewer', 'builder'],
      ['other', 'builder']
    ] as const) {
      const text = [
        '---',
        'schema_version: 2',
        'id: ' + id,
        'name: ' + id,
        'provider: mailbox',
        'activation: mailbox',
        'capabilities: [review]',
        'capability_profile: read-only',
        'allowed_targets: [human:owner, agent:' + target + ']',
        '---',
        'Geheime Rolle'
      ].join('\n')
      await writeFile(join(profile, id + '.md'), text)
    }
    const file = (...parts: string[]) => absolutePath(join(root, 'data', ...parts))
    const host = inboxHost(file)
    coordinator = createInboxCoordinator({
      host,
      desktop: true,
      files,
      // Der Teststamm ist kein Repository. Bei jedem Auftrag bis zum Laufwerksstamm
      // nach .git zu suchen, würde die Laufzeit vom Inhalt des Testrechners abhängig machen.
      gitFiles: { kind: async () => undefined, readText: async () => undefined },
      listWorktrees: async () => ({ value: '' }),
      writer: createInboxThreadWriter(files)
    })
    const data = jsonInbox(createAppData(file))
    access = createInboxAccess(data, coordinator)
    const claims = createInboxClaims(coordinator)
    coordinator.onCommand(createInboxMcp({ coordinator, access, claims, files, data, watcher }).handle)
  })
  afterEach(async () => {
    for (const connection of connections.splice(0)) connection.close()
    await coordinator.dispose()
    // Unter Windows kann das Schließen des letzten Besitzers noch kurz in den Testordner schreiben.
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  })

  it('verweigert fremde Anfragen ohne Lesen von Profilen oder Verlauf', async () => {
    const call = await connect()
    const reads = vi.spyOn(files, 'readText')
    try {
      expect(await call('list_messages')).toHaveProperty('reason', 'unauthorized')
      expect(reads).not.toHaveBeenCalled()
    } finally {
      reads.mockRestore()
    }
  })

  it('zeigt die Agenten ohne schreibenden Zugriff auf Aufträge', async () => {
    const call = await start(builder, reviewer)
    const writes = vi.spyOn(coordinator, 'run')
    try {
      expect(first(await call('list_agents'))).toHaveProperty('address', reviewer)
      expect(writes).not.toHaveBeenCalled()
    } finally {
      writes.mockRestore()
    }
  })

  it('belegt die Sichtbarkeit erst beim Schreiben und liest keine unbeteiligten Rollen erneut', async () => {
    const call = await start(builder, reviewer)
    const send = {
      title: 'Prüfung',
      to: [reviewer],
      kind: 'message',
      body: 'Test',
      expects_response: false,
      idempotency_key: 'vorher'
    }
    const reads = vi.spyOn(files, 'readText')
    const result = value(await call('send_message', send))
    const thread = String(field(result, 'thread_id'))
    const message = String(field(result, 'message_id'))
    const publish = coordinator.publish
    const queue = vi.spyOn(coordinator, 'publish').mockImplementationOnce(async (...args) => {
      await rm(join(root, '.minimap', 'chats', thread, message + '.md'))
      return publish(...args)
    })
    try {
      expect(await call('send_message', { ...send, thread_id: thread, idempotency_key: 'nachher' })).toHaveProperty(
        'reason',
        'missing'
      )
      expect(reads.mock.calls.filter(([, entry]) => entry.endsWith('/other.md'))).toHaveLength(0)
    } finally {
      queue.mockRestore()
      reads.mockRestore()
    }
  })

  it('liefert für alle 14 Werkzeuge Eingabeschemata und bindet dauerhafte Zustimmung an denselben Schlüssel', async () => {
    expect(inboxMcpTools).toHaveLength(14)
    expect(
      inboxMcpTools.every(
        (tool) => tool.inputSchema.type === 'object' && tool.inputSchema.additionalProperties === false
      )
    ).toBe(true)
    const identity = newInboxIdentity()
    const call = await connect(identity)
    expect(await call('list_messages')).toEqual({ reason: 'unauthorized' })
    expect(await call('get_inbox_info', { versions: [77] })).toEqual({ reason: 'unsupported_version' })
    expect(await call('get_inbox_info')).toEqual({ value: { version: 2, registration_required: true } })
    const request = register(builder, reviewer)
    expect(await call('register_agent', request)).toMatchObject({ value: { state: 'pending' } })
    expect(await call('register_agent', { ...request, rights: ['read'] })).toEqual({ reason: 'conflict' })
    await approve()
    const second = await connect(identity)
    expect(await second('get_inbox_info')).toMatchObject({ value: { actor: builder, version: 2 } })
    const fresh = await connect()
    expect(await fresh('list_agents')).toEqual({ reason: 'unauthorized' })
    const list = await second('list_agents', { capability: 'review' })
    expect(value(list)).toMatchObject({ items: [{ address: reviewer }] })
    expect(JSON.stringify(list)).not.toContain('Geheime Rolle')
    const state = await access.review(root, () => true)
    if ('reason' in state) throw new Error(state.reason)
    await access.review(root, () => true, { kind: 'revoke', generation: state.value.grants[0]!.generation })
    expect(await second('list_agents')).toEqual({ reason: 'revoked' })
  })

  it('bindet den offenen Antrag nach erneutem Identitätsnachweis an genau die neue Verbindung', async () => {
    const identity = newInboxIdentity()
    const first = await connect(identity)
    const request = register(builder, reviewer)
    expect(await first('register_agent', request)).toMatchObject({ value: { state: 'pending' } })
    const next = await connect(identity)
    expect(await next('register_agent', request)).toMatchObject({ value: { state: 'pending' } })
    const pending = await access.review(root, () => true)
    if ('reason' in pending) throw new Error(pending.reason)
    expect(pending.value.grants).toHaveLength(1)
    await access.review(root, () => true, { kind: 'once', generation: pending.value.grants[0]!.generation })
    expect(await first('list_agents')).toEqual({ reason: 'unauthorized' })
    expect(await next('list_agents')).toHaveProperty('value')
    expect(await next('revoke', { actor: builder })).toEqual({ reason: 'invalid_input' })
  })

  it('bietet einem genehmigten temporären Agenten ein temporäres Postfach ohne Profildatei', async () => {
    const actor = 'agent:temp'
    const call = await start(actor, builder)
    const receipt = await humanAssignment(coordinator, root, actor)
    expect(receipt).toHaveProperty('ok', true)
    const item = first(await call('list_messages'))
    const delivery_id = field(item, 'delivery_id')
    expect(delivery_id).toEqual(expect.any(String))
    const result = await call('claim_delivery', {
      delivery_id,
      expected_revision: field(item, 'revision'),
      idempotency_key: 'wählen'
    })
    expect(value(result)).toHaveProperty('claim_id')
  })

  it('zählt einen Zwischenstand nicht als Antwort', async () => {
    const a = await start(builder, reviewer)
    const b = await start(reviewer, builder)
    const request = value(
      await a('send_message', {
        idempotency_key: 'anfrage',
        title: 'Test',
        body: 'Bitte prüfen',
        to: [reviewer],
        kind: 'question'
      })
    )
    const parent_id = field(request, 'message_id')
    const sent = value(await b('reply', { parent_id, body: 'Noch in Arbeit', idempotency_key: 'status' }))
    const path = join(
      root,
      '.minimap',
      'chats',
      String(field(sent, 'thread_id')),
      String(field(sent, 'message_id')) + '.md'
    )
    const text = await readFile(path, 'utf8')
    expect(text).toContain('kind: response')
    await writeFile(path, text.replace('kind: response', 'kind: status'))
    expect(await a('wait_for_reply', { parent_id, timeout_ms: 500 })).toEqual({ reason: 'expired' })
  })

  it('begrenzt die Wartezeit schon beim ersten Lesen', async () => {
    const a = await start(builder, reviewer)
    const entered = barrier()
    const blocked = barrier()
    const read = vi.spyOn(files, 'readText').mockImplementationOnce(async () => {
      entered.release()
      await blocked.reached
      return { reason: 'missing' }
    })
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    try {
      const answer = a('wait_for_reply', { parent_id: 'cf72d00b-f385-4c33-9efb-a84986ca25fa', timeout_ms: 100 })
      await entered.reached
      await vi.advanceTimersByTimeAsync(100)
      expect(await answer).toEqual({ reason: 'expired' })
      expect(read.mock.settledResults[0]?.type).toBe('incomplete')
    } finally {
      vi.useRealTimers()
      blocked.release()
      read.mockRestore()
    }
  })

  it('wartet nur auf eigene Antworten und beendet beim Entzug sowie beim Trennen die Beobachtung', async () => {
    const a = await start(builder, reviewer)
    const b = await start(reviewer, builder)
    const send = async (key: string) =>
      field(
        value(
          await a('send_message', {
            idempotency_key: key,
            title: 'Prüfung',
            body: key,
            kind: 'message',
            to: [reviewer]
          })
        ),
        'message_id'
      )
    const parent_id = await send('eins')
    expect(await b('wait_for_reply', { parent_id, timeout_ms: 20000 })).toEqual({ reason: 'missing' })
    expect(await a('wait_for_reply', { parent_id, timeout_ms: 20001 })).toEqual({ reason: 'invalid_input' })
    const waiting = a('wait_for_reply', { parent_id, timeout_ms: 20000 })
    await vi.waitFor(() => expect(watcher.watch).toHaveBeenCalledTimes(1), { timeout: 10000 })
    expect(await a('wait_for_reply', { parent_id, timeout_ms: 20000 })).toEqual({ reason: 'busy' })
    expect(await send('nebenläufig')).toEqual(expect.any(String))
    const reply = value(await b('reply', { idempotency_key: 'antwort', parent_id, body: 'OK' }))
    watcher.watch.mock.calls[0]![2]({ kind: 'rescan' })
    expect(await waiting).toEqual({
      value: { message_id: field(reply, 'message_id'), thread_id: field(reply, 'thread_id') }
    })
    const next = await send('zwei')
    const revoked = a('wait_for_reply', { parent_id: next, timeout_ms: 20000 })
    await vi.waitFor(() => expect(watcher.watch).toHaveBeenCalledTimes(2), { timeout: 10000 })
    const current = await access.review(root, () => true)
    if ('reason' in current) throw new Error(current.reason)
    await access.review(root, () => true, {
      kind: 'revoke',
      generation: current.value.grants.find((g) => g.requested.actor === builder)!.generation
    })
    expect(await revoked).toEqual({ reason: 'revoked' })
    const own = field(
      value(
        await b('send_message', { idempotency_key: 'drei', title: 'Neu', body: 'Neu', kind: 'message', to: [builder] })
      ),
      'message_id'
    )
    const lost = b('wait_for_reply', { parent_id: own, timeout_ms: 20000 })
    await vi.waitFor(() => expect(watcher.watch).toHaveBeenCalledTimes(3), { timeout: 10000 })
    connections.at(-1)?.close()
    await lost
    await vi.waitFor(() => expect(closeWatch).toHaveBeenCalledTimes(3), { timeout: 3000 })
  })
  it('trennt Postfächer und Cursor und weist fremde Absender, Zielorte und verborgene Verläufe ab', async () => {
    const a = await start(builder, reviewer)
    const b = await start(reviewer, builder)
    const message = {
      title: 'Prüfung',
      kind: 'message',
      body: 'Bitte lesen',
      to: [reviewer],
      idempotency_key: 'eins',
      expects_response: false
    }
    expect(await a('send_message', { ...message, from: reviewer })).toEqual({ reason: 'invalid_input' })
    expect(await a('send_message', { ...message, to: ['agent:other'] })).toEqual({ reason: 'unauthorized' })
    const [one, two] = await Promise.all([
      a('send_message', message),
      a('send_message', { ...message, idempotency_key: 'zwei' })
    ])
    expect(value(one)).toMatchObject({ published: true })
    expect(value(two)).toMatchObject({ published: true })
    expect(await a('send_message', message)).toEqual(one)
    expect(await a('send_message', { ...message, body: 'Änderung' })).toEqual({ reason: 'conflict' })
    expect(await a('send_message', { ...message, priority: 'sofort' })).toEqual({ reason: 'invalid_input' })
    expect(value(await a('list_messages'))).toMatchObject({ items: [] })
    const page = await b('list_messages', { limit: 1 })
    const cursor = field(value(page), 'next_cursor')
    expect(typeof cursor).toBe('string')
    const next = await b('list_messages', { cursor, limit: 1 })
    expect(first(page)).not.toEqual(first(next))
    expect(await a('list_messages', { cursor, limit: 1 })).toEqual({ reason: 'invalid_input' })
    expect(value(await b('list_threads'))).toMatchObject({ items: expect.any(Array) })
    const thread_id = field(value(one), 'thread_id')
    expect(first(await b('read_thread', { thread_id }))).toMatchObject({ body: message.body })
    const other = await start('agent:other', builder)
    expect(await other('read_thread', { thread_id })).toEqual({ reason: 'missing' })
    const question = await a('ask_human', {
      idempotency_key: 'frage',
      question: 'Welches Ziel?',
      reason: 'Zwei Varianten',
      impact: 'Wartet',
      options: ['A', 'B']
    })
    expect(value(question)).toHaveProperty('action_id')
  })

  it('bindet die Ergebnisnachricht an den begonnenen Anspruch und bestätigt den Abschluss getrennt', async () => {
    const a = await start(builder, reviewer)
    const b = await start(reviewer, builder)
    const delegate = {
      idempotency_key: 'auftrag',
      priority: 'urgent',
      continuation: 'first',
      title: 'Review',
      to: [reviewer],
      goal: 'Prüfen',
      source: 'Ausgabe',
      decisions: [],
      artifacts: [],
      open_questions: [],
      next_step: 'Antwort'
    }
    expect(await a('delegate', { ...delegate, artifacts: ['../fremd'] })).toHaveProperty('reason')
    const task = value(await a('delegate', delegate))
    const parent_id = field(task, 'message_id')
    const letter = first(await b('list_messages'))
    expect(letter).toMatchObject({ kind: 'handoff', priority: 'urgent' })
    const delivery_id = field(letter, 'delivery_id')
    const expected_revision = field(letter, 'revision')
    const request = { delivery_id, expected_revision, idempotency_key: 'übernahme' }
    expect(await a('claim_delivery', request)).toHaveProperty('reason')
    const claim = value(await b('claim_delivery', request))
    const claim_id = field(claim, 'claim_id')
    expect(
      value(await b('acknowledge', { delivery_id, claim_id, phase: 'received', idempotency_key: 'erhalt' }))
    ).toMatchObject({ state: 'claimed' })
    expect(
      value(await b('acknowledge', { delivery_id, claim_id, phase: 'started', idempotency_key: 'beginn' }))
    ).toMatchObject({ state: 'running' })
    const answer = value(await b('reply', { claim_id, parent_id, body: 'Freigegeben', idempotency_key: 'antwort' }))
    const result_id = field(answer, 'message_id')
    expect(
      value(await b('acknowledge', { delivery_id, claim_id, phase: 'completed', result_id, idempotency_key: 'ende' }))
    ).toMatchObject({ state: 'completed' })
    expect(value(await a('delivery_status', { delivery_id }))).toMatchObject({ state: 'completed', attempts: 1 })
    expect(first(await a('list_messages'))).toMatchObject({
      body: 'Freigegeben',
      reply_to: parent_id,
      continuation_summary: { order_id: parent_id, condition: 'first', result_ids: [result_id] }
    })
  })

  it('liest beim Senden nur das Ziel und verweigert verborgene und doppelte Herkunft', async () => {
    const a = await start(builder, reviewer)
    const outsider = await start('agent:other', builder)
    const request = {
      title: 'Ziel',
      to: [reviewer],
      kind: 'message',
      body: 'Inhalt',
      expects_response: false,
      idempotency_key: 'eins'
    }
    const result = value(await a('send_message', request))
    const thread = String(field(result, 'thread_id')),
      id = String(field(result, 'message_id'))
    const original = join(root, '.minimap', 'chats', thread)
    const other = '4b16cb6d-aaea-4921-a75a-1e8c7602a306'
    const folder = join(root, '.minimap', 'chats', other)
    const header = await readFile(join(original, 'thread.md'), 'utf8')
    const text = await readFile(join(original, id + '.md'), 'utf8')
    await mkdir(folder)
    await writeFile(join(folder, 'thread.md'), header.replaceAll(thread, other))
    await writeFile(join(folder, id + '.md'), text.replaceAll(thread, other))
    const message = { ...request, thread_id: thread, idempotency_key: 'zwei' }
    expect(await a('send_message', message)).toHaveProperty('reason', 'missing')
    await rm(join(folder, id + '.md'))
    const fresh = 'cd6a247c-209f-4e31-b901-afdb102b4800'
    await writeFile(join(folder, fresh + '.md'), text.replaceAll(thread, other).replaceAll(id, fresh))
    const reads = vi.spyOn(files, 'readText')
    const lists = vi.spyOn(files, 'list')
    try {
      expect(await outsider('send_message', { ...message, to: [builder] })).toHaveProperty('reason')
      expect(await a('send_message', message)).toHaveProperty('value')
      expect(reads.mock.calls.map(([, entry]) => entry).filter((entry) => entry.includes(other))).toEqual([])
      expect(lists.mock.calls.some(([, entry]) => entry.includes(other))).toBe(false)
    } finally {
      lists.mockRestore()
      reads.mockRestore()
    }
  })
})
