/**
 * Die Inbox über HTTP im Koordinator der App (mcp-server/05, Spec Q15, ADR 0020): Ein HTTP-Client am echten
 * MCP-Endpunkt und ein stdio-Client sind gleichzeitig verbunden. Die App schreibt als einzige ins Journal, der
 * stdio-Weg reicht weiter; gleiche Idempotenzschlüssel ergeben dieselben IDs. Ein HTTP-Client braucht dieselbe lokale
 * Freigabe wie ein stdio-Client; das Token vergibt keine Identität. Endet die App, übernimmt der stdio-Weg.
 */
import * as v from 'valibot'
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { InboxFile } from '@src/main/ports/inbox-host'
import { inboxMcpTools } from '@src/main/agent-inbox'
import { inboxEndpoint, inboxStack, valueOf, type InboxStack } from './inbox-http.testutil'

const entry = v.object({ kind: v.string(), key: v.optional(v.string()), messageId: v.optional(v.string()) })
/** Die Reservierungen im Journal der Veröffentlichungen (ADR 0020: Inbox, Akteur, Idempotenzschlüssel). */
function reservationsIn(lines: { value: string[] } | { reason: string } | undefined) {
  if (!lines || 'reason' in lines) throw new Error('Journal nicht lesbar ' + JSON.stringify(lines))
  return lines.value.map((line) => v.parse(entry, JSON.parse(line))).filter((row) => row.kind === 'reserve')
}

describe('Inbox über HTTP und stdio zugleich', { timeout: 60000 }, () => {
  let base: string
  let root: AbsolutePath
  let file: InboxFile
  let app: InboxStack
  let stdio: InboxStack
  let http: Awaited<ReturnType<typeof inboxEndpoint>>
  const ends: (() => unknown)[] = []

  beforeEach(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'inbox-http-')))
    root = absolutePath(join(base, 'projekt'))
    file = (...names) => absolutePath(join(base, 'Daten', ...names))
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
    const profile = [
      '---',
      'schema_version: 2',
      'id: builder',
      'name: builder',
      'provider: mailbox',
      'activation: mailbox',
      'allowed_targets: [human:owner]',
      'capability_profile: read-only',
      '---',
      'Testrolle'
    ]
    await writeFile(join(root, '.minimap', 'agents', 'builder.md'), profile.join('\n'))
    app = inboxStack(file, true)
    expect(await app.coordinator.resolve(root)).toHaveProperty('value')
    http = await inboxEndpoint(app, () => [root])
    stdio = inboxStack(file, false)
  })
  afterEach(async () => {
    for (const end of ends.splice(0)) await end()
    await http.close()
    await app.coordinator.dispose()
    await stdio.coordinator.dispose()
    await rm(base, { recursive: true, force: true, maxRetries: 3 })
  })

  const register = (name: string, agent?: string) => ({
    name,
    ...(agent && { agent_id: agent }),
    rights: ['read', 'send', 'create'],
    targets: ['human:owner'],
    idempotency_key: 'anmelden-' + name
  })
  const message = (key: string, body: string) => ({
    idempotency_key: key,
    title: 'Bericht',
    body,
    kind: 'message',
    to: ['human:owner']
  })
  async function grants() {
    const list = await app.access.review(root, () => true)
    if ('reason' in list) throw new Error(list.reason)
    return list.value.grants
  }
  /** Gibt alle offenen Anträge frei; dauerhaft nur, wo der Schlüssel bleibt (`canPersist`, wie ein stdio-Platz). */
  async function approve() {
    for (const grant of (await grants()).filter((g) => g.state === 'pending')) {
      const kind = grant.canPersist ? 'always' : 'once'
      expect(await app.access.review(root, () => true, { kind, generation: grant.generation })).toHaveProperty('value')
    }
  }
  async function messageFiles() {
    const chats = join(root, '.minimap', 'chats')
    const threads = await readdir(chats).catch(() => [])
    const found = await Promise.all(threads.map((thread) => readdir(join(chats, thread))))
    return found.flat().filter((name) => name.endsWith('.md') && name !== 'thread.md')
  }

  it('bietet über HTTP dieselben Werkzeuge mit denselben Schemas wie das stdio-Programm', async () => {
    const web = await http.client(root)
    expect(web.sdk.getServerVersion()).toMatchObject({ name: 'minimap-inbox', version: '2.0.0' })
    const listed = await web.sdk.listTools()
    // So listet sie auch `serveInbox` über stdio (`src/main/adapters/inbox-stdio/transport.ts`).
    const overStdio = inboxMcpTools.map((tool) => ({ ...tool, inputSchema: { ...tool.inputSchema, type: 'object' } }))
    expect(listed.tools).toHaveLength(14)
    expect(listed.tools).toEqual(overStdio)
    // Ohne Hinweise (agenten-zugriff/06): Nur Werkzeuge, die sie angeben, bekommen `annotations`.
    expect(listed.tools.filter((tool) => 'annotations' in tool || 'outputSchema' in tool)).toEqual([])
  })

  it('ein Schreiber: parallele Veröffentlichung von HTTP und stdio, gleiche Schlüssel ergeben dieselben IDs', async () => {
    const web = await http.client(root)
    const local = await stdio.connect(root)
    ends.push(local.close)
    expect(await web.call('register_agent', register('Builder über HTTP', 'builder'))).toMatchObject({
      value: { state: 'pending', actor: 'agent:builder' }
    })
    expect(await local.call('register_agent', register('Builder über stdio', 'builder'))).toMatchObject({
      value: { state: 'pending', actor: 'agent:builder' }
    })
    expect((await grants()).map((grant) => grant.client).sort()).toEqual(['HTTP', 'MCP'])
    await approve()
    // Solange die App läuft, besitzt sie die Inbox; der stdio-Koordinator schreibt nicht selbst.
    expect(await stdio.coordinator.writable(root)).toBeUndefined()
    expect(await app.coordinator.writable(root)).toBe(root)

    const same = message('gemeinsam', 'Gleicher Inhalt von beiden Wegen')
    const sent = await Promise.all([
      ...[0, 1, 2].flatMap(() => [web.call('send_message', same), local.call('send_message', same)]),
      ...[0, 1, 2, 3].map((i) => web.call('send_message', message('http-' + i, 'HTTP ' + i))),
      ...[0, 1, 2, 3].map((i) => local.call('send_message', message('stdio-' + i, 'stdio ' + i)))
    ])
    const values = sent.map(valueOf)
    const shared = values.slice(0, 6)
    for (const value of shared) {
      expect(value['message_id']).toBe(shared[0]!['message_id'])
      expect(value['thread_id']).toBe(shared[0]!['thread_id'])
    }
    const ids = new Set(values.map((value) => value['message_id']))
    expect(ids.size).toBe(9)

    expect(await messageFiles()).toHaveLength(9)
    const reserves = reservationsIn(await app.coordinator.inspectJournal?.('publication', root))
    expect(reserves).toHaveLength(9)
    expect(new Set(reserves.map((row) => row.key)).size).toBe(9)
    expect(new Set(reserves.map((row) => row.messageId))).toEqual(ids)
  })

  it('zwei HTTP-Clients mit demselben Token sind zwei Identitäten; ohne Freigabe wird nichts geschrieben', async () => {
    const [first, second] = await Promise.all([http.client(root), http.client(root)])
    const a = valueOf(await first.call('register_agent', register('Erster')))
    const b = valueOf(await second.call('register_agent', register('Zweiter')))
    expect(a['state']).toBe('pending')
    expect(a['actor']).not.toBe(b['actor'])
    const listed = await grants()
    expect(listed).toHaveLength(2)
    expect(listed.every((grant) => grant.client === 'HTTP' && grant.state === 'pending')).toBe(true)
    // Ein flüchtiger Schlüssel kann nicht dauerhaft freigegeben werden, wie ein stdio-Client ohne Platz.
    expect(listed.every((grant) => !grant.canPersist)).toBe(true)

    expect(await first.call('send_message', message('ohne', 'Ohne Freigabe'))).toEqual({ reason: 'unauthorized' })
    expect(await first.call('get_inbox_info')).toEqual({ value: { version: 2, registration_required: true } })
    expect(await messageFiles()).toEqual([])

    const generation = listed.find((grant) => grant.requested.actor === a['actor'])!.generation
    expect(await app.access.review(root, () => true, { kind: 'once', generation })).toHaveProperty('value')
    expect(valueOf(await first.call('send_message', message('mit', 'Mit Freigabe')))).toHaveProperty('message_id')
    expect(await second.call('send_message', message('mit', 'Mit Freigabe'))).toEqual({ reason: 'unauthorized' })
    expect(await messageFiles()).toHaveLength(1)
  })

  it('endet die App, enden die HTTP-Verbindungen, und der stdio-Weg schreibt ohne Verlust weiter', async () => {
    const web = await http.client(root)
    const local = await stdio.connect(root)
    ends.push(local.close)
    await web.call('register_agent', register('Web', 'builder'))
    await local.call('register_agent', register('Lokal', 'builder'))
    await approve()
    const before = await Promise.all([
      web.call('send_message', message('vorher-http', 'Vor dem Ende über HTTP')),
      local.call('send_message', message('vorher-stdio', 'Vor dem Ende über stdio'))
    ])
    const earlier = before.map((result) => valueOf(result)['message_id'])

    await http.close()
    await app.coordinator.dispose()
    await expect(web.call('get_inbox_info')).rejects.toThrow()

    const after = valueOf(await local.call('send_message', message('nachher', 'Nach dem Ende der App')))
    expect(await stdio.coordinator.writable(root)).toBe(root)
    // Eine Wiederholung nach dem Wechsel liefert dieselbe ID, auch für einen Schlüssel aus der Zeit der App.
    const again = valueOf(await local.call('send_message', message('vorher-stdio', 'Vor dem Ende über stdio')))
    expect(again['message_id']).toBe(earlier[1])
    expect(await messageFiles()).toHaveLength(3)
    const reserved = reservationsIn(await stdio.coordinator.inspectJournal?.('publication', root))
    expect(reserved).toHaveLength(3)
    expect(new Set(reserved.map((row) => row.messageId))).toEqual(new Set([...earlier, after['message_id']]))
  })
})
