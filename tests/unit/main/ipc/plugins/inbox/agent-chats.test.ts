/** Die Chats des mitgelieferten Agenten über dem echten Koordinator: nur belegte Nachrichten, jede Antwort einmal. */
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxCoordinator,
  createInboxThreadWriter,
  emptyDeliverySnapshot,
  postFromInbox
} from '@src/main/agent-inbox'
import { reconcile } from '@src/main/agent-inbox/checkpoint'
import { candidates } from '@src/main/agent-inbox/dispatch-plan'
import { inboxAgentChats } from '@src/main/ipc/plugins/inbox/agent-chats'
import { SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_ID, shippedAgentProfile } from '@src/shared/agent-profiles/shipped-agent'
import type { NewChatInput } from '@src/shared/agent-inbox/chat-writes'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { clip } from '@src/shared/prompts/clip'
import { snapshot } from '@tests/fakes/inbox-snapshot'

describe('Chats des mitgelieferten Agenten', () => {
  let base: string
  let root: AbsolutePath
  let worktree: AbsolutePath
  let coordinator: ReturnType<typeof createInboxCoordinator>
  const writer = createInboxThreadWriter(files)

  beforeEach(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'agent-chats-')))
    root = absolutePath(join(base, 'projekt'))
    worktree = absolutePath(join(base, 'zweig'))
    const admin = join(root, '.git', 'worktrees', 'zweig')
    await mkdir(admin, { recursive: true })
    await mkdir(worktree)
    await writeFile(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    await writeFile(join(worktree, '.git'), 'gitdir: ' + admin)
    await writeFile(join(admin, 'commondir'), '../..')
    await writeFile(join(admin, 'gitdir'), join(worktree, '.git'))
    coordinator = createCoordinator()
  })
  const createCoordinator = () =>
    createInboxCoordinator({
      host: inboxHost((...names) => absolutePath(join(base, 'userdata', ...names))),
      desktop: true,
      gitFiles,
      listWorktrees: async () => ({
        value: ['main', 'zweig']
          .map(
            (branch, at) => `worktree ${[root, worktree][at]}\nHEAD ${'a'.repeat(40)}\nbranch refs/heads/${branch}\n\n`
          )
          .join('')
      }),
      trackedInbox: async () => ({ value: '' }),
      writer,
      files
    })
  afterEach(async () => {
    await coordinator.dispose()
    await rm(base, { recursive: true, force: true })
  })

  const post = async (change: Partial<NewChatInput> = {}, profiles: AgentProfile[] = [], context = root) => {
    const posted = await postFromInbox(
      { context, writer, coordinator, snapshot: { ...snapshot([]), profiles }, live: () => true },
      {
        to: [SHIPPED_AGENT_ADDRESS],
        body: 'Was sehe ich?',
        kind: 'question',
        mode: 'addressed',
        expectsResponse: true,
        references: [],
        ...change
      }
    )
    if ('reason' in posted) throw new Error(posted.reason)
    return posted.id
  }
  // Pausen prüft `tests/unit/main/app/agent-pause.test.ts` über der echten Zustellung.
  const delivery = {
    read: async () => emptyDeliverySnapshot,
    stopping: () => false,
    journalFailed: async () => false,
    waits: () => false,
    arrived: () => undefined,
    observe: () => ({ dispose: () => undefined })
  }
  const chats = () => {
    const port = inboxAgentChats({ coordinator, files, delivery })
    const open = async (...given: Parameters<typeof port.open>) => {
      const found = await port.open(...given)
      if ('reason' in found) throw new Error(found.reason)
      return found
    }
    return { ...port, open }
  }
  const documents = async (chat: string) =>
    (await readdir(join(root, '.minimap', 'chats', chat))).filter((name) => name !== 'thread.md')

  it('liest, was der Mensch im Fenster schrieb, und legt die Antwort mit gleichem Schlüssel einmal an', async () => {
    const chat = await post()
    expect(await chats().rootOf(root, SHIPPED_AGENT_ID)).toBe(root)
    const [message, ...rest] = await chats().open(root, SHIPPED_AGENT_ID)
    expect(rest).toEqual([])
    expect(message).toMatchObject({ chat, text: expect.stringContaining('Was sehe ich?') })
    const reply = { chat, message: message!.id, key: `assistant/offer:${message!.id}`, text: 'Das Board.' }
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ ok: true })
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ ok: true })
    expect(await documents(chat)).toHaveLength(2)
    // Beantwortet: Auch ohne Journal löst sie nichts mehr aus.
    expect(await chats().open(root, SHIPPED_AGENT_ID)).toEqual([])
  })

  it('stellt eine Antwort über der Grenze einer Nachricht ganz zu, in Teilen, und jeden Teil einmal', async () => {
    const chat = await post()
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    const text = Array.from({ length: 4_000 }, (_, line) => `Zeile ${line} mit Umlauten äöü und 😀 `.repeat(2)).join(
      '\n'
    )
    const reply = { chat, message: message!.id, key: `assistant/answer:${message!.id}`, text }
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ ok: true })
    const count = (await documents(chat)).length
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ ok: true })
    // Nach einem Absturz kennt das Journal nur die gekürzte Fassung: Was schon im Chat steht, bleibt.
    expect(await chats().reply(root, SHIPPED_AGENT_ID, { ...reply, text: clip(text, 200_000, 'bytes') })).toEqual({
      ok: true
    })
    expect(await documents(chat)).toHaveLength(count)
    const resolved = await coordinator.resolve(root)
    if ('reason' in resolved) throw new Error(resolved.reason)
    const state = await coordinator.inspectCurrent(resolved.value)
    if ('reason' in state) throw new Error(state.reason)
    const answers = state.value.inventory.threads[0]!.messages.filter(({ from }) => from === SHIPPED_AGENT_ADDRESS)
    const written = answers.map(({ body }) => body.trim()).join('\n')
    for (const line of [0, 1_999, 3_999]) expect(written).toContain(`Zeile ${line} mit`)
    expect(written.length).toBeGreaterThan(text.length - 2 * answers.length)
  })

  it('übergeht eine Datei, die nur den Menschen als Absender nennt', async () => {
    const chat = await post()
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    const folder = join(root, '.minimap', 'chats', chat)
    const foreign = '11111111-1111-4111-8111-111111111111'
    const text = await readFile(join(folder, `${message!.id}.md`), 'utf8')
    await writeFile(join(folder, `${foreign}.md`), text.replaceAll(message!.id, foreign))
    expect((await chats().open(root, SHIPPED_AGENT_ID)).map(({ id }) => id)).toEqual([message!.id])
  })

  it('nennt die Umgebung des Fensters, in dem der Mensch schrieb, auch nach einem Neustart', async () => {
    // Den Stamm bestätigt der Hauptordner; danach darf auch das Fenster des Worktrees schreiben.
    const here = await post()
    const there = await post({}, [], worktree)
    const windows = async () =>
      new Map((await chats().open(root, SHIPPED_AGENT_ID)).map(({ chat, environment }) => [chat, environment]))
    const expected = new Map([
      [here, root],
      [there, worktree]
    ])
    expect(await windows()).toEqual(expected)
    await coordinator.dispose()
    coordinator = createCoordinator()
    expect(await windows()).toEqual(expected)
    // Die Datei, die andere Programme lesen, nennt den Ordner nicht.
    const [name] = await documents(there)
    expect(await readFile(join(root, '.minimap', 'chats', there, name!), 'utf8')).not.toContain(worktree)
  })

  it('liest eine Nachricht ohne Angabe, etwa aus einer älteren Fassung', async () => {
    const chat = await post()
    await rm(join(base, 'userdata', 'inbox-environment'), { recursive: true, force: true })
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    expect(message).toMatchObject({ chat })
    expect(message).not.toHaveProperty('environment')
  })

  it('nennt, warum ein Chat die Antwort nicht nimmt', async () => {
    const chat = await post()
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    const reply = { chat, message: message!.id, key: 'k', text: 'Zu spät' }
    await writer.change(root, { threadId: chat, change: { kind: 'archive' } })
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ reason: 'chat-archived' })
    await writer.change(root, { threadId: chat, change: { kind: 'delete' } })
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ reason: 'chat-missing' })
  })

  it('ruht, wenn das Projekt ein Profil mit seiner Kennung hat, auch ein ungültiges', async () => {
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
    await writeFile(join(root, '.minimap', 'agents', `${SHIPPED_AGENT_ID}.md`), 'kein Profil')
    expect(await chats().rootOf(root, SHIPPED_AGENT_ID)).toBeUndefined()
  })

  it('schreibt keine zweite Antwort, wenn unter seiner Adresse schon ein Profil des Projekts antwortete', async () => {
    const chat = await post()
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    const reply = { chat, message: message!.id, text: 'Vom Profil' }
    await chats().reply(root, SHIPPED_AGENT_ID, { ...reply, key: 'profil' })
    const late = { ...reply, key: 'spät', text: 'Vom mitgelieferten' }
    expect(await chats().reply(root, SHIPPED_AGENT_ID, late)).toEqual({ ok: true })
    expect(await documents(chat)).toHaveLength(2)
  })

  const note = { kind: 'message', body: 'Nur zur Kenntnis', expectsResponse: false } as const
  const builder: AgentProfile = { ...shippedAgentProfile, id: 'builder', name: 'Builder' }
  const addProfile = async (id: string) => {
    await mkdir(join(root, '.minimap', 'agents'), { recursive: true })
    const fields = 'provider: claude-code\nmodel: default\neffort: default\nactivation: addressed'
    const rest = 'allowed_targets: ["human:owner"]\ncapability_profile: read-only\nmax_concurrent_runs: 1'
    const text = `---\nschema_version: 1\nid: ${id}\nname: ${id}\ndescription: Prüft\n${fields}\n${rest}\n---\nPrüfe.\n`
    await writeFile(join(root, '.minimap', 'agents', `${id}.md`), text)
  }
  /** Wen die Zustellung der Inbox im Projekt starten würde. */
  const started = async () => {
    const resolved = await coordinator.resolve(root)
    if ('reason' in resolved) throw new Error(resolved.reason)
    const current = await coordinator.inspectCurrent(resolved.value)
    if ('reason' in current) throw new Error(current.reason)
    const { inventory, pending } = current.value
    return {
      profiles: inventory.profiles.map(({ id }) => id),
      ids: candidates(inventory, pending, { trust: 'verified', grants: [] }).map(({ profile }) => profile.id)
    }
  }

  it('liest auch eine schlichte erste Nachricht, die keine Antwort erwartet, und beantwortet sie einmal', async () => {
    const chat = await post(note)
    const [message, ...rest] = await chats().open(root, SHIPPED_AGENT_ID)
    expect(rest).toEqual([])
    expect(message).toMatchObject({ chat, text: expect.stringContaining('Nur zur Kenntnis') })
    // Die gespeicherte Nachricht zeigt die Wahl des Nutzers.
    const text = await readFile(join(root, '.minimap', 'chats', chat, `${message!.id}.md`), 'utf8')
    expect(text).toContain('expects_response: false')
    const reply = { chat, message: message!.id, key: `assistant/offer:${message!.id}`, text: 'Danke.' }
    expect(await chats().reply(root, SHIPPED_AGENT_ID, reply)).toEqual({ ok: true })
    expect(await chats().open(root, SHIPPED_AGENT_ID)).toEqual([])
  })

  it('liest eine schlichte Notiz an eine Gruppe, ohne dass der andere Empfänger startet', async () => {
    await addProfile('builder')
    const to = ['agent:builder', SHIPPED_AGENT_ADDRESS]
    const chat = await post({ ...note, to }, [builder])
    expect((await chats().open(root, SHIPPED_AGENT_ID)).map((entry) => entry.chat)).toEqual([chat])
    expect(await started()).toEqual({ profiles: ['builder'], ids: [] })
    await post({ to }, [builder])
    expect((await started()).ids).toEqual(['builder'])
  })

  it('übergeht eine schlichte Notiz, die nur an einen anderen Agenten geht', async () => {
    await addProfile('builder')
    await post({ ...note, to: ['agent:builder'] }, [builder])
    expect(await chats().open(root, SHIPPED_AGENT_ID)).toEqual([])
    expect((await started()).ids).toEqual([])
  })

  it('startet auf Notizen an ein Projektprofil mit seiner Kennung nicht, auch nicht, wenn es später fehlt', async () => {
    await addProfile(SHIPPED_AGENT_ID)
    await post(note, [shippedAgentProfile])
    await post(note, [shippedAgentProfile])
    expect(await started()).toEqual({ profiles: [SHIPPED_AGENT_ID], ids: [] })
    await rm(join(root, '.minimap', 'agents', `${SHIPPED_AGENT_ID}.md`))
    expect(await chats().open(root, SHIPPED_AGENT_ID)).toEqual([])
  })

  it('überlässt einem später angelegten Profil mit seiner Kennung keine Nachricht, die er schon beantwortet hat', async () => {
    const chat = await post()
    const [message] = await chats().open(root, SHIPPED_AGENT_ID)
    await chats().reply(root, SHIPPED_AGENT_ID, { chat, message: message!.id, key: 'k', text: 'Das Board.' })
    await addProfile(SHIPPED_AGENT_ID)
    expect(await started()).toEqual({ profiles: [SHIPPED_AGENT_ID], ids: [] })
    await post({}, [shippedAgentProfile])
    expect((await started()).ids).toEqual([SHIPPED_AGENT_ID])
  })

  it('behält eine unbeantwortete schlichte Notiz, wenn zwischendurch ein Projektprofil da ist', async () => {
    const chat = await post(note)
    expect((await chats().open(root, SHIPPED_AGENT_ID)).map((entry) => entry.chat)).toEqual([chat])
    await addProfile(SHIPPED_AGENT_ID)
    // Das Profil startet auf sie nicht, und eine Notiz an das Profil bleibt auch danach liegen.
    expect(await started()).toEqual({ profiles: [SHIPPED_AGENT_ID], ids: [] })
    await post(note, [shippedAgentProfile])
    expect((await started()).ids).toEqual([])
    await rm(join(root, '.minimap', 'agents', `${SHIPPED_AGENT_ID}.md`))
    expect((await chats().open(root, SHIPPED_AGENT_ID)).map((entry) => entry.chat)).toEqual([chat])
  })

  it('holt eine schlichte Notiz nicht nach, die ein früherer Abgleich schon kannte', async () => {
    await post(note)
    const resolved = await coordinator.resolve(root)
    if ('reason' in resolved) throw new Error(resolved.reason)
    const current = await coordinator.inspectCurrent(resolved.value)
    if ('reason' in current) throw new Error(current.reason)
    const { inventory } = current.value
    const [{ id, messages }] = inventory.threads as [(typeof inventory.threads)[number]]
    // So stand der Abgleich vorher im Journal: bekannt, aber nicht vorgemerkt.
    const known = messages.map((entry) => ({
      id: entry.id,
      threadId: id,
      actor: entry.from,
      fingerprint: entry.fingerprint
    }))
    const { checkout } = resolved.value
    const old = { version: 1 as const, inboxId: resolved.value.id, checkout, known, receipts: [], pending: [] }
    expect(reconcile(resolved.value, inventory, new Set(), old).pending).toEqual([])
    expect(
      reconcile(resolved.value, inventory, new Set(), { ...old, known: [], receipts: known }).pending
    ).toHaveLength(1)
  })
})
