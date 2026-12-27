import * as v from 'valibot'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { inboxHost, newInboxIdentity } from '@src/main/adapters/app-data/inbox-host'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { createInboxClaims, createInboxCoordinator, createInboxThreadWriter } from '@src/main/agent-inbox'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

describe('Ein Schreiber pro bestätigter Inbox', () => {
  let base: string
  let root: AbsolutePath
  let common: string
  let branch = 'main'
  let head = 'a'.repeat(40)
  const worktrees: AbsolutePath[] = []
  let tracked = ''
  const services: ReturnType<typeof createInboxCoordinator>[] = []
  /** Hält die Frage nach den Worktrees an, bis der Test sie freigibt. */
  let hold: Promise<void> | undefined
  function start(desktop: boolean, failReceipt = () => false) {
    const host = inboxHost((...names) => absolutePath(join(base, 'userdata', ...names)))
    const listWorktrees = async () => {
      await hold
      const listed = [root, ...worktrees].map(
        (path) => `worktree ${path}\nHEAD ${head}\nbranch refs/heads/${branch}\n\n`
      )
      return { value: listed.join('') }
    }
    const service = createInboxCoordinator({
      host: {
        ...host,
        journal(kind) {
          const open = host.journal(kind)
          if (kind !== 'checkpoint') return open
          return async (root) => {
            const log = await open(root)
            if ('reason' in log) return log
            return {
              ...log,
              async append(line) {
                if (line.startsWith('{"version":2,') && failReceipt()) return { reason: 'unavailable' } as const
                return log.append(line)
              }
            }
          }
        }
      },
      desktop,
      gitFiles,
      listWorktrees,
      trackedInbox: async () => ({ value: tracked }),
      writer: createInboxThreadWriter(files),
      files
    })
    services.push(service)
    return service
  }
  beforeEach(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'inbox-koordinator-')))
    root = absolutePath(join(base, 'main'))
    common = join(root, '.git')
    worktrees.length = 0
    tracked = ''
    hold = undefined
    branch = 'main'
    head = 'a'.repeat(40)
    await mkdir(common, { recursive: true })
    await writeFile(join(common, 'HEAD'), 'ref: refs/heads/main\n')
    for (const name of ['eins', 'zwei']) {
      const context = absolutePath(join(base, name))
      worktrees.push(context)
      const admin = join(common, 'worktrees', name)
      await mkdir(admin, { recursive: true })
      await mkdir(context)
      await writeFile(join(context, '.git'), 'gitdir: ' + admin)
      await writeFile(join(admin, 'commondir'), '../..')
      await writeFile(join(admin, 'gitdir'), join(context, '.git'))
    }
  })
  afterEach(async () => {
    await Promise.all(services.splice(0).map((service) => service.dispose()))
    await rm(base, { recursive: true, force: true })
  })

  it('nimmt nach dem Beenden keine Leihe mehr: Der nächste Koordinator darf schreiben', async () => {
    const first = start(true)
    expect(await first.writable(root)).toBe(root)
    // Eine Lesung fragt noch Git, während die Inbox endet (Abschalten, Neustart im selben Prozess).
    let release = () => undefined as void
    hold = new Promise((resolve) => (release = resolve))
    const late = first.scan(root)
    await first.dispose()
    release()
    expect(await late).toEqual({ reason: 'unavailable' })
    expect(await start(true).writable(root)).toBe(root)
  })

  it('ordnet beide Prüfverläufe nur dem registrierten Hauptordner zu', async () => {
    const desktop = start(true)
    expect(await desktop.reviewRoot(worktrees[0]!)).toHaveProperty('reason')
    const registered = await desktop.reviewRoot(root)
    if ('reason' in registered) throw new Error(registered.reason)
    for (const context of worktrees) {
      expect(await desktop.reviewRoot(context)).toMatchObject({ value: { root, context, id: registered.value.id } })
    }
    expect(await readdir(root)).toEqual(['.git'])
  })

  it('repariert ausschließlich die noch ausstehende Bestätigung nach einem Schreibfehler', async () => {
    let fail = true
    const desktop = start(true, () => fail)
    const found = await desktop.resolve(root)
    if ('reason' in found) throw new Error(found.reason)
    expect(await desktop.scan(root)).toEqual({ value: [] })
    const send = () =>
      desktop.publish(
        root,
        {
          actor: 'human:owner',
          inboxId: found.value.id,
          idempotencyKey: 'abbruch',
          to: ['agent:tester'],
          kind: 'assignment',
          title: 'Korrektur',
          body: 'Bitte prüfen',
          expectsResponse: true,
          references: []
        },
        async () => true
      )
    expect(await send()).toHaveProperty('reason')
    expect(await desktop.scan(root)).toEqual({ value: [] })
    fail = false
    const post = await send()
    if ('reason' in post) throw new Error(post.reason)
    const scan = await desktop.scan(root)
    expect(scan).toMatchObject({ value: [{ id: post.messageId, origin: 'verified' }] })
    if ('reason' in scan) throw new Error(scan.reason)
    expect(await desktop.acknowledge(root, scan.value[0]!)).toEqual({ ok: true })
    expect(await send()).toEqual(post)
    expect(await desktop.scan(root)).toEqual({ value: [] })
  }, 30000)

  it('behält eine offene Zustellung nach einem Commit und gibt eine unbelegte Sperre auf einem anderen Branch frei', async () => {
    const desktop = start(true)
    const found = await desktop.resolve(root)
    if ('reason' in found) throw new Error(found.reason)
    const actor = 'agent:tester'
    const post = await desktop.publish(
      root,
      {
        actor: 'human:owner',
        inboxId: found.value.id,
        idempotencyKey: 'wechsel',
        to: [actor],
        kind: 'assignment',
        title: 'Korrektur',
        body: 'Bitte prüfen',
        expectsResponse: true,
        references: []
      },
      async () => true
    )
    if ('reason' in post) throw new Error(post.reason)
    expect(await desktop.scan(root)).toMatchObject({ value: [{ id: post.messageId, origin: 'verified' }] })
    let now = 1000
    const claims = createInboxClaims(desktop, () => now)
    const offered = await claims.offer(root, {
      messageId: post.messageId,
      threadId: post.threadId,
      fingerprint: post.fingerprint,
      recipient: actor
    })
    if ('reason' in offered) throw new Error(offered.reason)
    head = 'b'.repeat(40)
    expect(await desktop.scan(root)).toMatchObject({ value: [{ id: post.messageId, origin: 'verified' }] })
    const reservation = {
      actor,
      deliveryId: offered.value.deliveryId,
      via: 'automatic' as const,
      leaseMs: 1000,
      expectedRevision: 1,
      idempotencyKey: 'reservieren'
    }
    expect(await claims.reserve(root, reservation, async () => true)).toMatchObject({ value: { state: 'claimed' } })
    branch = 'andere'
    await writeFile(join(common, 'HEAD'), 'ref: refs/heads/andere')
    now += 2000
    expect(await desktop.scan(root)).toEqual({ value: [] })
    expect(await claims.list(root)).toEqual({ value: [] })
    branch = 'main'
    await writeFile(join(common, 'HEAD'), 'ref: refs/heads/main')
    now = 1000
    expect(await claims.list(root)).toMatchObject({ value: [{ state: 'queued', revision: 3 }] })
  }, 30000)

  function latch() {
    let resolve = () => {}
    const promise = new Promise<void>((done) => {
      resolve = done
    })
    return { resolve, promise }
  }
  it('übergibt einen laufenden stdio-Besitzer ohne zweifachen Schreiber und verbindet den Client neu', async () => {
    const host = inboxHost((...names) => absolutePath(join(base, 'userdata', ...names)))
    if ('reason' in (await host.bind(root, root, true, true))) throw new Error('Bestätigung fehlt')
    const client = start(false)
    client.onCommand(async (peer) => ({ owner: 'stdio', principal: peer.principalId }))
    const channel = await client.connect(root, newInboxIdentity())
    if ('reason' in channel) throw new Error(channel.reason)
    const initial = await channel.value.request({ handover: true })
    expect(initial).toMatchObject({ owner: 'stdio' })
    expect(await client.writable(root)).toBe(root)
    const desktop = start(true)
    desktop.onCommand(async (peer) => ({ owner: 'desktop', principal: peer.principalId }))
    const release = latch()
    const entered = latch()
    const work = client.run(root, async () => {
      entered.resolve()
      await release.promise
      return { ok: true }
    })
    await entered.promise
    const next = desktop.writable(root)
    release.resolve()
    expect(await work).toEqual({ ok: true })
    expect(await next).toBe(root)
    expect(await client.writable(root)).toBeUndefined()
    const after = await channel.value.request({})
    const peer = v.object({ owner: v.string(), principal: v.string() })
    expect(after).toEqual({ owner: 'desktop', principal: v.parse(peer, initial).principal })
    const journal = await desktop.openDelivery(root)
    if ('reason' in journal) throw new Error(journal.reason)
    await journal.close()
    channel.value.close()
  }, 30000)

  it('bewahrt einen inzwischen zugestellten Auftrag bei einer verspäteten passiven Beobachtung', async () => {
    await rm(common, { recursive: true })
    const desktop = start(true)
    const found = await desktop.resolve(root)
    if ('reason' in found) throw new Error(found.reason)
    const passive = await createInboxScanner(files, root)()
    expect(await desktop.scan(root, passive, null)).toEqual({ value: [] })
    const post = await desktop.publish(
      root,
      {
        actor: 'human:owner',
        inboxId: found.value.id,
        idempotencyKey: 'auftrag',
        to: ['agent:tester'],
        kind: 'assignment',
        title: 'Aktiv',
        body: 'Bitte prüfen',
        expectsResponse: true,
        references: []
      },
      async () => true
    )
    if ('reason' in post) throw new Error(post.reason)
    const current = await desktop.scan(root)
    expect(current).toMatchObject({ value: [{ id: post.messageId, origin: 'verified' }] })
    expect(await desktop.scan(root, passive, 'ref: refs/heads/main')).toEqual({ reason: 'conflict' })
    expect(await desktop.scan(root, { ...passive, complete: false }, null)).toEqual({ reason: 'unavailable' })
    expect(await desktop.scan(root, passive, null)).toEqual(current)
  }, 30000)

  it('teilt die Inbox zwischen Fenstern und prüft die Git-Gegenrichtung erneut', async () => {
    const desktop = start(true)
    const first = await desktop.resolve(root)
    expect(first).toHaveProperty('value')
    if ('reason' in first) return
    for (const context of worktrees)
      expect(await desktop.resolve(context)).toMatchObject({ value: { root, context, id: first.value.id } })
    await writeFile(join(common, 'worktrees', 'eins', 'gitdir'), join(worktrees[1]!, '.git'))
    expect(await desktop.resolve(worktrees[0]!)).toHaveProperty('reason')
    await rm(common, { recursive: true })
    expect(await desktop.resolve(root)).toHaveProperty('reason')
  })

  it('bindet zwei getrennte Verbindungen an den Gewinner und verbietet stillen Besitzwechsel', async () => {
    const desktop = start(true),
      a = start(false),
      b = start(false)
    expect(await a.resolve(root)).toHaveProperty('reason')
    await desktop.resolve(root)
    desktop.onCommand(async (channel, input) => ({
      owner: 'desktop',
      principal: channel.principalId,
      connection: channel.connectionId,
      input
    }))
    const [one, two] = await Promise.all([a.connect(root, newInboxIdentity()), b.connect(root, newInboxIdentity())])
    expect(one).toHaveProperty('value')
    expect(two).toHaveProperty('value')
    if ('reason' in one || 'reason' in two) return
    const first = await one.value.request({ principalId: 'fremd' })
    expect(first).toMatchObject({ owner: 'desktop' })
    expect(first).not.toMatchObject({ principal: 'fremd' })
    expect(await two.value.request({})).not.toEqual(first)
    expect(await a.openDelivery(root)).toHaveProperty('reason')
    one.value.close()
    two.value.close()
  })

  it('erlaubt bei geschlossener App einem stdio-Prozess den Besitz, aber keine Ausführung', async () => {
    const host = inboxHost((...names) => absolutePath(join(base, 'userdata', ...names)))
    expect(await host.bind(root, root, true, true)).toHaveProperty('value')
    const one = start(false)
    const two = start(false)
    one.onCommand(async ({ connectionId, principalId }) => ({ connectionId, principalId }))
    expect(await one.scan(root)).toMatchObject({ value: [] })
    expect(await one.openDelivery(root)).toHaveProperty('reason')
    const identity = newInboxIdentity()
    const first = await two.connect(root, identity)
    const second = await two.connect(root, identity)
    if ('reason' in first || 'reason' in second) throw new Error('Verbindungsaufbau fehlgeschlagen')
    const peer = await first.value.request({})
    const next = await second.value.request({})
    expect(peer).toHaveProperty('principalId')
    expect(next).not.toEqual(peer)
    expect(await two.connect(root, { ...identity, sign: newInboxIdentity().sign })).toHaveProperty('reason')
    first.value.close()
    second.value.close()
  })

  it('hält die Zuordnung für normale Projektordner ohne Git und blockiert die zweite Instanz', async () => {
    await rm(common, { recursive: true })
    const first = start(true)
    const second = start(true)
    const elected = await Promise.all([first.writable(root), second.writable(root)])
    expect(elected.filter(Boolean)).toEqual([root])
    const owner = elected[0] ? first : second
    expect(await owner.scan(root)).toEqual({ value: [] })
  })

  it('veröffentlicht pro Stamm einmal und trennt Historie, Offline-Beleg und Branchwechsel', async () => {
    const desktop = start(true)
    const found = await desktop.resolve(root)
    if ('reason' in found) throw new Error(found.reason)
    const command = {
      inboxId: found.value.id,
      actor: 'agent:builder',
      idempotencyKey: 'probe',
      title: 'Aufgabe',
      to: ['agent:reviewer'],
      kind: 'assignment' as const,
      body: 'Prüfen',
      expectsResponse: true,
      references: []
    }
    expect(await desktop.scan(root)).toMatchObject({ value: [] })
    const send = (context: AbsolutePath) => desktop.publish(context, command, async () => true)
    const [first, second] = await Promise.all(worktrees.map(send))
    expect(first).toHaveProperty('ok', true)
    expect(second).toEqual(first)
    if (!first || 'reason' in first) return
    const folder = join(root, '.minimap', 'chats', first.threadId)
    const text = await readFile(join(folder, first.messageId + '.md'), 'utf8')
    const direct = '11111111-2222-4333-8444-555555555555'
    await writeFile(join(folder, direct + '.md'), text.replaceAll(first.messageId, direct))
    expect(await desktop.scan(root)).toMatchObject({
      value: expect.arrayContaining([
        expect.objectContaining({ id: first.messageId, origin: 'verified' }),
        expect.objectContaining({ id: direct, origin: 'approval' })
      ])
    })
    const check = join(base, 'userdata', 'inbox-checkpoint', 'agent-inbox')
    await rm(join(check, (await readdir(check))[0]!))
    expect(await desktop.scan(root)).toEqual({ value: [] })
    const imported = '22222222-2222-4333-8444-555555555555'
    tracked = `.minimap/chats/${first.threadId}/${imported}.md\0`
    await writeFile(join(folder, imported + '.md'), text.replaceAll(first.messageId, imported))
    expect(await desktop.scan(root)).toEqual({ value: [] })
    await writeFile(join(folder, direct + '.md'), text.replaceAll(first.messageId, direct) + 'Geändert')
    expect(await desktop.scan(root)).toMatchObject({ value: [{ id: direct, origin: 'conflict' }] })
    head = 'b'.repeat(40)
    expect(await desktop.scan(root)).toMatchObject({ value: [] })
    branch = 'andere'
    await writeFile(join(common, 'HEAD'), 'ref: refs/heads/andere\n')
    expect(await desktop.scan(root)).toMatchObject({ value: [] })
    const log = join(base, 'userdata', 'inbox-publication', 'agent-inbox')
    await rm(join(log, (await readdir(log))[0]!))
    expect(await send(root)).toHaveProperty('reason')
  }, 30000)

  it('behandelt nur neue Belege vor dem ersten Abgleich als bestätigt und sperrt Wiederholung nach Journalverlust', async () => {
    const desktop = start(true)
    const resolved = await desktop.resolve(root)
    if ('reason' in resolved) throw new Error(resolved.reason)
    const thread = '1b74dcaf-5f28-45be-8155-c75256ada015'
    const id = 'b46102cb-7a13-415d-bc30-40912584bafa'
    const folder = join(root, '.minimap', 'chats', thread)
    await mkdir(folder, { recursive: true })
    const actor = 'human:owner',
      to = ['agent:reviewer'],
      created_at = new Date().toISOString()
    const draft = {
      actor,
      to,
      kind: 'assignment' as const,
      body: 'Neu',
      expectsResponse: true,
      references: [],
      inboxId: resolved.value.id,
      idempotencyKey: 'publizieren',
      title: 'Neu'
    }
    const send = () => desktop.publish(root, draft, async () => true)
    const save = (name: string, fields: object) =>
      writeFile(
        join(folder, name + '.md'),
        '---\n' + JSON.stringify({ schema_version: 2, created_at, ...fields }) + '\n---\nHistorie\n'
      )
    await save('thread', {
      id: thread,
      title: 'Alt',
      participants: [actor, ...to],
      created_by: actor,
      mode: 'addressed',
      lifecycle: 'open'
    })
    await save(id, {
      id,
      thread_id: thread,
      from: actor,
      to,
      kind: 'assignment',
      correlation_id: id,
      expects_response: true
    })
    const post = await send()
    if ('reason' in post) throw new Error(post.reason)
    const scan = await desktop.scan(root)
    expect(scan).toMatchObject({ value: [{ id: post.messageId, origin: 'verified' }] })
    if ('reason' in scan) throw new Error(scan.reason)
    expect(await desktop.acknowledge(root, scan.value[0]!)).toEqual({ ok: true })
    expect(await send()).toEqual(post)
    expect(await desktop.scan(root)).toEqual({ value: [] })
    const check = join(base, 'userdata', 'inbox-checkpoint', 'agent-inbox')
    await rm(join(check, (await readdir(check))[0]!))
    expect(await send()).toEqual(post)
    expect(await desktop.scan(root)).toEqual({ value: [] })
    head = 'c'.repeat(40)
    expect(await send()).toEqual(post)
    expect(await desktop.scan(root)).toEqual({ value: [] })
  }, 30000)
})
