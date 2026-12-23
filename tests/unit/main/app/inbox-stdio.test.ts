import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { randomUUID } from 'node:crypto'
import { profilePresets } from '@src/shared/agent-inbox/profile-presets'
import { measureInbox } from './inbox-measurement'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, writeFile, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import {
  createInboxAccess,
  createManagedInbox,
  createInboxDispatch,
  previewInboxProfile,
  saveInboxProfile,
  answerInboxQuestion,
  createInboxClaims,
  createInboxCoordinator,
  createInboxMcp,
  createInboxThreadWriter,
  type InboxCoordinator,
  type InboxAccess
} from '@src/main/agent-inbox'
import * as v from 'valibot'
import { inboxSnapshotSchema } from '@src/shared/agent-inbox/model'
import type { InboxProfileWrite } from '@src/shared/agent-inbox/profile-edit'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { fixtureRuntime } from '../agent-inbox/delivery-fixture'
import { issueManagedInboxIdentity } from '@src/main/adapters/app-data/inbox-identity'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { platform } from '@src/main/adapters/platform'
import { isRecord } from '@src/shared/util/as-object'

describe('MCP über zwei getrennte stdio-Prozesse', { timeout: 90000 }, () => {
  let directory: string
  let root: AbsolutePath
  let binary: string
  let prefix: string[]
  let env: Record<string, string>
  let file: (...names: string[]) => AbsolutePath
  let coordinator: InboxCoordinator
  let access: InboxAccess
  const clients: Client[] = []
  async function startDesktop() {
    coordinator = createInboxCoordinator({
      host: inboxHost(file),
      desktop: true,
      files,
      gitFiles,
      listWorktrees: async () => ({ reason: 'missing' }),
      writer: createInboxThreadWriter(files)
    })
    const data = jsonInbox(createAppData(file))
    access = createInboxAccess(data, coordinator)
    coordinator.onCommand(
      createInboxMcp({ coordinator, access, claims: createInboxClaims(coordinator), files, data, desktop: true }).handle
    )
    expect(await coordinator.resolve(root)).toHaveProperty('value')
  }
  function provision() {
    const slot = execFileSync(binary, [...prefix, 'provision', '--environment', root], {
      encoding: 'utf8',
      env,
      windowsHide: true
    }).trim()
    expect(slot).toMatch(/^[a-f0-9]{64}$/)

    return slot
  }
  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-stdio-')))
    root = absolutePath(join(directory, 'Projekt mit Leerzeichen'))
    const user = join(directory, 'Profil')
    const profile = join(user, ...(platform.id === 'darwin' ? ['Library', 'Application Support'] : []), 'Minimap')
    file = (...names: string[]) => absolutePath(join(profile, ...names))
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
    await startDesktop()
    binary = process.env['INBOX_BINARY'] ?? process.execPath
    prefix = []
    if (!process.env['INBOX_BINARY']) {
      prefix = [join(directory, 'inbox.cjs')]
      execFileSync(process.execPath, ['scripts/package/inbox-bundle.mjs', ...prefix], { windowsHide: true })
    }
    env = {
      // Ein externer Client erbt nicht zwingend das temporäre Verzeichnis der App.
      TMPDIR: directory,
      APPDATA: user,
      HOME: user,
      USERPROFILE: user,
      XDG_CONFIG_HOME: user,
      PATH: '',
      SystemRoot: process.env['SystemRoot'] ?? ''
    }
  }, 90000)
  afterEach(async () => {
    await Promise.all(clients.splice(0).map((c) => c.close()))
    await coordinator?.dispose()
    await rm(directory, { recursive: true, force: true })
  }, 30000)

  async function connect(slot?: string, turn?: string) {
    const client = new Client({ name: 'Prüfclient', version: '1' })
    clients.push(client)
    await client.connect(
      new StdioClientTransport({
        command: binary,
        args: [...prefix, 'inbox', '--environment', root],
        env: turn ? { ...env, MINIMAP_INBOX_TURN: turn } : slot ? { ...env, MINIMAP_INBOX_CLIENT: slot } : env,
        cwd: directory,
        stderr: 'pipe'
      })
    )
    const tools = await client.listTools()
    if (!turn) expect(tools.tools).toHaveLength(14)
    return async (name: string, args: Record<string, unknown> = {}) => {
      const result = await client.callTool({ name, arguments: args })
      expect(isRecord(result.structuredContent)).toBe(true)
      return result.structuredContent
    }
  }
  it('trennt Clients, weist fremde Absender ab und erlaubt nur dem bestätigten Schlüssel die Rückkehr', async () => {
    for (const [id, target] of [
      ['builder', 'reviewer'],
      ['reviewer', 'builder']
    ]) {
      const text = `---\nschema_version: 2\nid: ${id}\nname: ${id}\nprovider: mailbox\nactivation: mailbox\nallowed_targets: [agent:${target}]\ncapability_profile: read-only\n---\n`
      await writeFile(join(root, '.minimap', 'agents', id + '.md'), text)
    }
    const slot = provision()
    const [a, b] = await Promise.all([connect(slot), connect()])
    const request = (id: string, target: string) => ({
      agent_id: id,
      name: id,
      idempotency_key: 'anmeldung',
      rights: ['read', 'send', 'create'],
      targets: ['agent:' + target]
    })
    expect(await a('register_agent', request('builder', 'reviewer'))).toMatchObject({ value: { state: 'pending' } })
    expect(await b('register_agent', request('reviewer', 'builder'))).toMatchObject({ value: { state: 'pending' } })
    const review = await access.review(root, () => true)
    if ('reason' in review) throw new Error(review.reason)
    expect(review.value.grants).toHaveLength(2)
    for (const grant of review.value.grants) {
      expect(grant.canPersist).toBe(grant.requested.actor === 'agent:builder')
      expect(
        await access.review(root, () => true, {
          kind: grant.canPersist ? 'always' : 'once',
          generation: grant.generation
        })
      ).toHaveProperty('value')
    }
    const message = {
      title: 'Prüfung',
      to: ['agent:reviewer'],
      kind: 'message',
      body: 'Erste Zeile\nZweite Zeile',
      expects_response: false,
      idempotency_key: 'auftrag-1'
    }
    expect(await a('send_message', { ...message, from: 'agent:reviewer' })).toEqual({ reason: 'invalid_input' })
    expect(await a('send_message', message)).toMatchObject({ value: { published: true } })
    expect(await a('list_messages')).toMatchObject({ value: { items: [] } })
    expect(await b('list_messages')).toMatchObject({
      value: { items: [expect.objectContaining({ body: message.body })] }
    })
    await clients[0]!.close()
    const again = await connect(slot)
    expect(await again('get_inbox_info')).toMatchObject({ value: { actor: 'agent:builder' } })
    const unknown = await connect()
    expect(await unknown('list_messages')).toEqual({ reason: 'unauthorized' })
  })

  const reviewer = 'agent:reviewer'
  const builder = 'agent:builder'
  const owner = 'human:owner'
  const decision = 'Freigabe erteilt.'
  const conclusion = 'Änderungen geprüft und freigegeben.'

  async function sampleProfile(id: string, capabilities: readonly string[], targets: string[]) {
    const command: InboxProfileWrite = {
      kind: 'new',
      id,
      fields: {
        provider: id === 'builder' ? 'mailbox' : 'claude-code',
        name: id,
        description: id,
        activation: id === 'builder' ? 'disabled' : 'addressed',
        model: 'default',
        effort: 'default',
        capabilities: [...capabilities],
        capabilityProfile: 'read-only',
        body: 'Prüfe den Auftrag.',
        allowedTargets: targets
      }
    }
    const preview = await previewInboxProfile(files, root, command)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(await saveInboxProfile(files, root, { ...command, approval: preview.approval })).toEqual({ ok: true, id })
    const binding = await coordinator.resolve(root)
    if ('reason' in binding) throw new Error(binding.reason)
    const pending = await access.roles.review(files, root, binding.value.id, () => true)
    if ('reason' in pending) throw new Error(pending.reason)
    const token = pending.value.find((row) => row.after.profile.id === id)?.token
    if (!token) throw new Error('Rollenfreigabe fehlt')
    expect(
      await access.roles.review(files, root, binding.value.id, () => true, { id, token, includeOpen: true })
    ).toHaveProperty('value')
  }

  it('übergibt eine offline beantragte Freigabe an den Desktop und behält denselben SDK-Prozess', async () => {
    await sampleProfile('builder', ['build'], [owner])
    const slot = provision()
    await coordinator.dispose()
    const call = await connect(slot)
    expect(
      await call('register_agent', {
        agent_id: 'builder',
        name: 'builder',
        rights: ['read', 'send', 'create'],
        targets: [owner],
        idempotency_key: 'offline'
      })
    ).toMatchObject({ value: { state: 'pending' } })
    await startDesktop()
    expect(await coordinator.writable(root)).toBe(root)
    const review = await access.review(root, () => true)
    if ('reason' in review) throw new Error(review.reason)
    const [grant] = review.value.grants
    if (!grant?.canPersist) throw new Error('Bestätigung fehlt')
    expect(await access.review(root, () => true, { kind: 'always', generation: grant.generation })).toHaveProperty(
      'value'
    )
    expect(await call('get_inbox_info')).toMatchObject({ value: { actor: builder } })
    expect(
      await call('send_message', {
        title: 'Übergabe',
        to: [owner],
        kind: 'message',
        body: 'Nachricht nach Übernahme',
        expects_response: false,
        idempotency_key: 'übergeben'
      })
    ).toMatchObject({ value: { published: true } })
    const scan = await createInboxScanner(files, root)()
    expect(scan.threads).toMatchObject([{ messages: [{ body: 'Nachricht nach Übernahme', from: builder }] }])
    await coordinator.dispose()
    expect(await call('get_inbox_info')).toMatchObject({ value: { actor: builder } })
  }, 90000)
  async function approvedBuilder() {
    await sampleProfile('architect', profilePresets.architecture, [owner])
    await sampleProfile('reviewer', profilePresets.review, [owner, builder])
    await sampleProfile('builder', ['build'], [owner, reviewer])
    const call = await connect()
    expect(
      await call('register_agent', {
        agent_id: 'builder',
        name: 'Build',
        idempotency_key: 'anmeldung-1',
        rights: ['read', 'send', 'create', 'delegate', 'activate', 'claim'],
        targets: [reviewer, owner]
      })
    ).toMatchObject({ value: { state: 'pending' } })
    const review = await access.review(root, () => true)
    if ('reason' in review) throw new Error(review.reason)
    const grant = review.value.grants[0]!
    expect(await access.review(root, () => true, { kind: 'once', generation: grant.generation })).toHaveProperty(
      'value'
    )
    expect(await call('list_agents', { capability: 'review' })).toMatchObject({
      value: { items: [{ address: reviewer }] }
    })
    return call
  }

  async function desktop(starts: string[], reports: unknown[], ask = true) {
    const journal = await loadDeliveryJournal(coordinator.openDelivery, root)
    if ('reason' in journal) throw new Error(journal.reason)
    const claims = createInboxClaims(coordinator)
    const data = jsonInbox(createAppData(file))
    const parts = { coordinator, access, claims, files, data }
    const managed = createManagedInbox({
      ...parts,
      async issue(id, until) {
        const result = await issueManagedInboxIdentity(file, id, until)
        return 'reason' in result ? result : { value: { ...result.value, command: absolutePath(binary) } }
      },
      lease: async (_, work) => work()
    })
    coordinator.onCommand(createInboxMcp({ ...parts, managed, desktop: true }).handle)
    const runtime = fixtureRuntime({
      async *startTurn(input) {
        starts.push(input.runId)
        if (!input.managedMcp) throw new Error('Zugang fehlt')
        const call = await connect(undefined, input.managedMcp.handle)
        reports.push(await call('get_inbox_info'))
        if (ask && starts.length === 1)
          yield { kind: 'result', decision: { kind: 'request_human', body: 'Änderungen freigeben?' } }
        else if (input.prompt.includes(decision))
          yield { kind: 'result', decision: { kind: 'reply', body: conclusion } }
        else throw new Error('Entscheidung fehlt')
      }
    })
    const dispatch = createInboxDispatch(coordinator, claims, access, files)
    const engine = new DeliveryEngine(root, journal, { ...runtime, dispatch, managed, now: Date.now }, () => {})
    await engine.initialize()
    engine.resume()
    return engine
  }

  async function snapshot() {
    const scan = await createInboxScanner(files, root)()
    expect(scan.diagnostics).toEqual([])
    const threads = scan.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.map((message) => ({ ...message, isNew: true }))
    }))
    return v.parse(inboxSnapshotSchema, { ...scan, revision: 1, baseline: 1, threads, checkout: null })
  }

  const request = {
    idempotency_key: 'prüfung-1',
    title: 'Review',
    to: [reviewer],
    goal: 'Code prüfen',
    source: 'Änderung',
    decisions: [],
    artifacts: [],
    open_questions: [],
    next_step: 'Freigabe einholen'
  }

  it('Q174 verbindet externen Auftrag, menschliche Entscheidung und Rückgabe über Markdown', async () => {
    const starts: string[] = [],
      reports: unknown[] = []
    const service = await desktop(starts, reports)
    try {
      const call = await approvedBuilder()
      const accepted = await call('delegate', request)
      expect(accepted).toMatchObject({ value: { published: true } })
      expect(await call('delegate', request)).toEqual(accepted)
      const initial = await snapshot()
      const thread = initial.threads[0]!
      const original = thread.messages[0]!
      const folder = join(root, '.minimap', 'chats', thread.id)
      const markdown = (id: string) => readFile(join(folder, id + '.md'), 'utf8')
      const source = await markdown(original.id)
      await service.observe(initial)
      const approval = service.snapshot().deliveries[0]!
      expect(approval.status).toBe('awaiting_approval')
      expect(starts).toHaveLength(0)
      expect(await service.control({ id: approval.id, action: 'run' })).toEqual({ ok: true })
      const completed = (count: number) =>
        vi.waitFor(
          () => expect(service.snapshot().deliveries.filter((d) => d.status === 'completed')).toHaveLength(count),
          { timeout: 50000, interval: 100 }
        )
      await completed(1)
      expect(starts).toHaveLength(1)
      const pending = await snapshot()
      const question = pending.threads[0]!.messages[1]!
      expect(question).toMatchObject({ from: reviewer, to: [owner], kind: 'question', replyTo: original.id })
      const result = await answerInboxQuestion(
        createInboxThreadWriter(files),
        root,
        pending,
        {
          threadId: thread.id,
          messageId: question.id,
          action: { kind: 'answer', note: decision }
        },
        undefined,
        { coordinator, context: root, live: () => true, deliveries: service.snapshot().deliveries }
      )
      expect(result).toHaveProperty('ok', true)
      await service.observe(await snapshot())
      await completed(2)
      expect(new Set(starts).size).toBe(2)
      expect(reports).toEqual(
        [1, 2].map(() => ({ value: expect.objectContaining({ actor: reviewer, thread_id: thread.id }) }))
      )
      expect(await call('list_messages')).toMatchObject({
        value: { items: [{ from: reviewer, body: conclusion, expects_response: false }] }
      })
      const history = (await snapshot()).threads[0]!.messages
      expect(history.map((item) => item.from)).toEqual([builder, reviewer, owner, reviewer])
      expect(history[3]?.to).toEqual([builder])
      expect(history.map((item) => item.replyTo)).toEqual([null, ...history.slice(0, 3).map((item) => item.id)])
      expect(new Set(history.map((item) => item.correlationId))).toEqual(new Set([original.correlationId]))
      expect((await readdir(folder)).filter((f) => f.endsWith('.md'))).toHaveLength(5)
      expect(await markdown(original.id)).toBe(source)
      for (const item of history) expect(await markdown(item.id)).toContain(item.body)
      await service.observe(await snapshot())
      expect(starts).toHaveLength(2)
    } finally {
      await service.close()
    }
  }, 180000)

  it('Q174 leitet bei einer kopierten, unbelegten Rückfrage kein Ergebnis an Dritte weiter', async () => {
    const starts: string[] = []
    const service = await desktop(starts, [], false)
    try {
      const call = await approvedBuilder()
      expect(await call('delegate', request)).toMatchObject({ value: { published: true } })
      const initial = await snapshot()
      const thread = initial.threads[0]!
      const original = thread.messages[0]!
      // Die Datei behauptet den Absender und dieselbe Kette. Ihr fehlt der Beleg eines abgeschlossenen Anspruchs.
      const id = randomUUID()
      const head = {
        schema_version: 2,
        id,
        thread_id: thread.id,
        created_at: new Date().toISOString(),
        from: reviewer,
        to: [owner],
        kind: 'question',
        reply_to: original.id,
        correlation_id: original.correlationId,
        expects_response: true
      }
      await writeFile(
        join(root, '.minimap', 'chats', thread.id, id + '.md'),
        '---\n' + JSON.stringify(head) + '\n---\nFreigabe?'
      )
      const response = await answerInboxQuestion(
        createInboxThreadWriter(files),
        root,
        await snapshot(),
        { threadId: thread.id, messageId: id, action: { kind: 'answer', note: decision } },
        undefined,
        { coordinator, context: root, live: () => true, deliveries: [] }
      )
      expect(response).toHaveProperty('ok', true)
      await service.observe(await snapshot())
      await vi.waitFor(() => expect(service.snapshot().deliveries.some((d) => d.status === 'completed')).toBe(true), {
        timeout: 50000,
        interval: 100
      })
      expect(starts).toHaveLength(1)
      expect(await call('list_messages')).toMatchObject({ value: { items: [] } })
      expect((await snapshot()).threads[0]!.messages.at(-1)).toMatchObject({ body: conclusion, to: [owner] })
    } finally {
      await service.close()
    }
  }, 120000)

  const output = process.env['INBOX_MEASURE_MCP']
  if (output)
    it('misst MCP-Entdeckung und Publikation mit getrennten Kaltwerten', async () => {
      await measureInbox(root, output, await approvedBuilder())
    }, 1800000)
})
