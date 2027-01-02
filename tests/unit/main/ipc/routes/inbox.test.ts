import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { inbox } from '@src/shared/contract/inbox'
import { initialMemory } from '@src/shared/agent-inbox/view-memory'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeInbox } from '@src/main/ipc/routes/inbox'
import {
  createInboxCoordinator,
  createInboxThreadWriter,
  createInboxAccess,
  createInboxReadModel,
  createInboxDelivery,
  createInboxBackground,
  emptyDeliverySnapshot
} from '@src/main/agent-inbox'
import { routeHarness } from '@tests/support/route-harness'
import { contentIn, fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { fixtureRuntime } from '../../agent-inbox/delivery-fixture'

const root = absolutePath('/stamm')
const context = absolutePath('/worktree')
const actor = 'agent:architekt'
const question = message(7, { from: actor, to: ['human:owner'], schemaVersion: 2 })
const answer = {
  threadId: question.threadId,
  messageId: question.id,
  action: { kind: 'answer' as const, note: 'Freigegeben' }
}
const chat = {
  mode: 'addressed' as const,
  kind: 'question' as const,
  to: [actor],
  body: 'Prüfen',
  expectsResponse: true,
  references: []
}
const unavailable = { reason: 'unavailable' } as const
const id = uid(510)

function memory(): AppData {
  const entries = new Map<string, Record<string, unknown>>()
  return {
    ...fakeAppData(),
    read: (key) => ({ ok: true, value: entries.get(key) }),
    setKey(key, name, value) {
      entries.set(key, { ...entries.get(key), [name]: value })
      return { ok: true }
    }
  }
}

function setup() {
  const sender = fakePage(9)
  let path: AbsolutePath | null = context
  const registry = { environmentOf: () => (path ? { path, name: 'Projekt' } : null) }
  const scopes = createConnectionScopes(vi.fn())
  const header = [
    '---',
    'schema_version: 1',
    'id: ' + question.threadId,
    'title: Rückfrage',
    'created_at: 2020-02-01T10:00:00Z',
    'created_by: human:owner',
    'participants: [human:owner, agent:architekt]',
    '---',
    ''
  ].join('\n')
  const files = memoryFiles({
    [entryPath('.minimap', 'chats', question.threadId, 'thread.md')]: header,
    '.minimap/agents/architekt.md':
      '---\nschema_version: 2\nid: architekt\nname: Architektur\nprovider: claude-code\nactivation: manual\ncapability_profile: read-only\nallowed_targets: [human:owner]\n---\nPrüfe.'
  })
  const raw = memory()
  const data = jsonInbox(raw)
  const writer = createInboxThreadWriter(files)
  const coordinator = createInboxCoordinator({
    host: {
      canonical: async () => root,
      bind: async () => ({ value: id }),
      elect: async () => ({ value: { owner: true, connect: async () => unavailable, dispose: async () => {} } }),
      journal: () => async () => unavailable,
      inspectJournal: async () => ({ value: [] })
    },
    desktop: true,
    files,
    writer,
    gitFiles: { kind: async () => undefined, readText: async () => undefined },
    listWorktrees: async () => ({ reason: 'missing' })
  })
  const access = createInboxAccess(data, coordinator)
  const publish = vi.spyOn(coordinator, 'publish').mockResolvedValue({
    ok: true,
    messageId: uid(8),
    threadId: question.threadId,
    fingerprint: 'a'.repeat(64),
    createdAt: question.createdAt
  })
  const snapshotData = snapshot([
    question,
    message(9),
    message(10, { threadId: uid(901), from: actor, to: ['human:owner'] })
  ])
  snapshotData.threads[0]!.schemaVersion = 2
  snapshotData.threads[1]!.lifecycle = 'archived'
  const log = { error: vi.fn() }
  const model = createInboxReadModel({ data, files, log, watcher: fakeFileWatcher(), branchOf: async () => null })
  const current = vi.spyOn(model, 'current').mockReturnValue(snapshotData)
  const read = vi.fn(async () => snapshotData)
  const subscribe = vi.spyOn(model, 'subscribe').mockReturnValue({ read, dispose: vi.fn() })
  const runtime = fixtureRuntime()
  const delivery = createInboxDelivery({
    ...runtime,
    log,
    openJournal: async () => unavailable,
    watchInbox: model.subscribe
  })
  const status = vi.spyOn(delivery, 'read').mockResolvedValue(emptyDeliverySnapshot)
  const tray = { available: () => true, inbox: vi.fn() }
  const background = createInboxBackground({ data, delivery, tray })
  const routes = routeHarness<Page>((router) =>
    routeInbox(
      router,
      model,
      registry,
      scopes.scopeOf,
      delivery,
      files,
      data,
      writer,
      undefined,
      undefined,
      coordinator,
      access,
      background
    )
  )
  return {
    sender,
    files,
    read,
    current,
    subscribe,
    status,
    delivery,
    coordinator,
    writer,
    publish,
    data: raw,
    snapshotData,
    background,
    tray,
    routes,
    access,
    runtime,
    leave() {
      path = null
    },
    switchRoot() {
      path = absolutePath('/anders')
    },
    async dispose() {
      scopes.endScopeOf(sender)
      background.dispose()
      await delivery.shutdown()
      model.dispose()
      await coordinator.dispose()
    }
  }
}

describe('Inbox-Routen am bestätigten Stamm', () => {
  let fx: ReturnType<typeof setup>
  beforeEach(() => {
    fx = setup()
  })
  afterEach(async () => fx.dispose())

  it('lehnt Zugriffe von der Startseite ohne Nebenwirkungen ab', async () => {
    const { routes, sender, current, publish, tray } = fx
    fx.leave()
    expect(await routes.call(inbox.search, { query: 'Prüfen' }, sender)).toEqual([])
    expect(await routes.call(inbox.createChat, chat, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.answerQuestion, answer, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.reviewRoles, {}, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.background, { enabled: true }, sender)).toBe('unavailable')
    expect(await routes.call(inbox.diagnose, 'export', sender)).toEqual(unavailable)
    expect(await routes.call(inbox.archiveInactive, null, sender)).toBe(0)
    expect(current).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
    expect(tray.inbox).not.toHaveBeenCalled()
  })

  it('liest nur die Historie des eigenen Ordners, wenn die Bindung nicht mehr verfügbar ist', async () => {
    const { routes, sender, coordinator, current, publish } = fx
    vi.spyOn(coordinator, 'resolve').mockResolvedValue(unavailable)
    vi.spyOn(coordinator, 'writable').mockResolvedValue(undefined)
    expect(await routes.call(inbox.search, { query: 'Rückfrage' }, sender)).toHaveLength(3)
    expect(current).toHaveBeenCalledWith(context)
    expect(await routes.call(inbox.createChat, chat, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.answerQuestion, answer, sender)).toEqual(unavailable)
    expect(publish).not.toHaveBeenCalled()
  })

  it('trennt offene, archivierte, ungelesene und vertagte Nachrichten im gemeinsamen Bestand', async () => {
    const { routes, sender, current, data, snapshotData } = fx
    const empty = { ...snapshotData.threads[0]!, id: uid(903), messages: [], title: 'Leer' }
    snapshotData.threads.push(empty)
    data.setKey(APP_FILES.inboxView, root, { ...initialMemory(), seen: [uid(10)] })
    data.setKey(APP_FILES.inboxDeferrals, root, { [question.id]: Date.now() + 60000 })
    const search = async (query: string) =>
      (await routes.call(inbox.search, { query }, sender)).map((row) => row.messageId).sort()
    expect(await search('is:open')).toEqual([uid(7), uid(9), undefined])
    expect(await search('is:archived')).toEqual([uid(10)])
    expect(await search('is:unread')).toEqual([uid(7)])
    expect(await search('is:deferred')).toEqual([uid(7)])
    expect(await search('is:unbekannt')).toEqual([])
    expect(current).toHaveBeenCalledWith(root)
  })

  it('gibt den Notstopp weiter, ohne auf den Stamm zu warten; während eines Commits steht der nicht fest', async () => {
    const { routes, sender, coordinator, delivery } = fx
    const emergency = vi.spyOn(delivery, 'emergency').mockResolvedValue({ ok: true })
    const stop = () => routes.call(inbox.manageChain, { action: 'emergency' }, sender)
    // Ein Ordner, den das Fenster noch nicht verfolgt, kommt mit dem zweiten Griff dazu.
    expect(await stop()).toEqual({ ok: true })
    expect(emergency).toHaveBeenCalledTimes(2)
    const writable = vi.spyOn(coordinator, 'writable').mockReturnValue(new Promise(() => undefined))
    expect(await stop()).toEqual({ ok: true })
    expect(emergency).toHaveBeenCalledTimes(3)
    writable.mockResolvedValue(undefined)
    expect(await stop()).toEqual({ ok: true })
    fx.leave()
    expect(await stop()).toEqual(unavailable)
    expect(emergency).toHaveBeenCalledTimes(4)
  })

  it.each([
    { format: 1, did: 'eine Nachricht', entry: inbox.sendMessage },
    { format: 2, did: 'eine Nachricht', entry: inbox.sendMessage },
    { format: 2, did: 'eine Antwort', entry: inbox.answerQuestion }
  ])('sucht im Format $format $did aus dem Fenster selbst, damit sie nicht als Bestand gilt', async (given) => {
    const { routes, sender, read, snapshotData } = fx
    if (given.format === 1) delete snapshotData.threads[0]!.schemaVersion
    const input = given.entry === inbox.sendMessage ? { ...chat, threadId: question.threadId } : answer
    const done = await routes.call(given.entry as typeof inbox.sendMessage, input as never, sender)
    expect(done).toMatchObject({ ok: true })
    expect(read).toHaveBeenLastCalledWith('id' in done ? done.id : undefined)
  })

  it('„Starten“ schickt eine liegen gebliebene Nachricht ab; alles andere ist ein gewöhnlicher Auftrag (504)', async () => {
    const { routes, sender, delivery, snapshotData } = fx
    const send = vi.spyOn(delivery, 'send').mockReturnValue(undefined)
    const control = vi.spyOn(delivery, 'control').mockResolvedValue({ ok: true })
    const last = Object.assign(snapshotData.threads[0]!.messages.at(-1)!, { isNew: false })
    const unheard = [{ messageId: last.id, recipients: ['pruefer'] }]
    const read = vi.spyOn(delivery, 'read').mockResolvedValue({ ...emptyDeliverySnapshot, unheard })
    const act = (id: string, action: 'run' | 'cancel') => routes.call(inbox.controlDelivery, { id, action }, sender)
    expect(await act(last.id, 'run')).toEqual({ ok: true })
    expect(send).toHaveBeenCalledExactlyOnceWith(root, last.id, root)
    expect(control).not.toHaveBeenCalled()
    await act(last.id, 'cancel')
    await act(uid(6), 'run')
    expect(control).toHaveBeenCalledTimes(2)
    // Der zweite Tipp, sobald die Zustellung sie hat: kein Fehler und kein neuer Versand.
    read.mockResolvedValue(emptyDeliverySnapshot)
    last.isNew = true
    expect(await act(last.id, 'run')).toEqual({ ok: true })
    expect(control).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenCalledOnce()
  })

  it.each([
    { name: '„Stoppen“', entry: inbox.controlDelivery, command: { id: uid(6), action: 'stop' as const } },
    { name: 'das Ende einer Kette', entry: inbox.manageChain, command: { action: 'end' as const, correlationId: id } }
  ])('gibt $name ab dem Klick weiter, ohne auf den Stamm zu warten', async ({ entry, command }) => {
    const { routes, sender, coordinator, delivery } = fx
    const control = vi.spyOn(delivery, 'control').mockResolvedValue({ ok: true })
    const manage = vi.spyOn(delivery, 'manage').mockResolvedValue({ ok: true })
    const calls = () => [...control.mock.calls, ...manage.mock.calls]
    const send = () => routes.call(entry as typeof inbox.manageChain, command as never, sender)
    // Verfolgt das Fenster den Ordner noch nicht, kommt zuerst der Stamm.
    expect(await send()).toEqual({ ok: true })
    vi.spyOn(coordinator, 'writable').mockReturnValue(new Promise(() => undefined))
    void send()
    await vi.waitFor(() => expect(calls()).toHaveLength(2))
    expect(calls()[1]).toEqual([root, command])
    // Der Stamm gehört dem Ordner, den das Fenster jetzt zeigt, nicht dem vorigen.
    fx.switchRoot()
    void send()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls()).toHaveLength(2)
  })

  it('meldet einem Fenster den Stand der Zustellung von selbst, wenn der Ordner erst gesperrt war (AGENT-35)', async () => {
    const { routes, sender, coordinator, delivery, status } = fx
    const locked = vi.spyOn(coordinator, 'holding').mockResolvedValue(unavailable)
    vi.spyOn(coordinator, 'writable').mockResolvedValueOnce(undefined)
    const follow = vi.spyOn(delivery, 'subscribe')
    const send = vi.spyOn(sender, 'send')
    expect(await routes.call(inbox.deliveries, undefined, sender)).toEqual(emptyDeliverySnapshot)
    expect(follow).not.toHaveBeenCalled()
    locked.mockRestore()
    const opened = { ...emptyDeliverySnapshot, revision: 7, journalAvailable: true }
    status.mockResolvedValue(opened)
    await vi.waitFor(() => expect(follow).toHaveBeenCalledExactlyOnceWith(root, expect.any(Function)), {
      timeout: 4_000
    })
    await vi.waitFor(() => expect(send).toHaveBeenCalledWith(inbox.deliveriesChanged.channel, opened))
  })

  it('verwirft Suchergebnisse nach einem Fensterwechsel', async () => {
    const { routes, sender, status } = fx
    status.mockImplementationOnce(async () => {
      fx.leave()
      return emptyDeliverySnapshot
    })
    expect(await routes.call(inbox.search, { query: 'Rückfrage' }, sender)).toEqual([])
  })

  it('bindet neue Aufträge und Antworten an Stamm, Fenster und Mensch', async () => {
    const { routes, sender, current, subscribe, publish } = fx
    expect(await routes.call(inbox.createChat, chat, sender)).toEqual({ ok: true, id: question.threadId })
    expect(await routes.call(inbox.answerQuestion, answer, sender)).toEqual({ ok: true, id: uid(8) })
    expect(current).toHaveBeenCalledWith(root)
    expect(subscribe).toHaveBeenCalledWith(root, expect.any(Function))
    expect(publish).toHaveBeenCalledTimes(2)
    expect(publish).toHaveBeenLastCalledWith(
      context,
      expect.objectContaining({ inboxId: id, actor: 'human:owner', replyTo: question.id }),
      expect.any(Function)
    )
    const live = publish.mock.calls[1]![2]
    expect(await live()).toBe(true)
    fx.switchRoot()
    expect(await live()).toBe(false)
  })

  it('verwirft eine V1-Antwort bei einem Fensterwechsel während des letzten Lesens', async () => {
    const { read, snapshotData, routes, sender, writer } = fx
    delete snapshotData.threads[0]!.schemaVersion
    delete snapshotData.threads[0]!.messages[0]!.schemaVersion
    const send = vi.spyOn(writer, 'publishMessage')
    read.mockImplementationOnce(async () => {
      fx.switchRoot()
      return snapshotData
    })
    expect(await routes.call(inbox.answerQuestion, answer, sender)).toEqual(unavailable)
    expect(send).not.toHaveBeenCalled()
  })

  it('verweigert neue Nachrichten und Antworten aus einem zerstörten Fenster', async () => {
    const { sender, routes, publish, current } = fx
    vi.spyOn(sender, 'isClosed').mockReturnValue(true)
    expect(await routes.call(inbox.createChat, chat, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.answerQuestion, answer, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.search, { query: 'Rückfrage' }, sender)).toEqual([])
    expect(current).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })

  it('bestätigt genau die geprüfte Rolle und lehnt einen veralteten Beleg ab', async () => {
    const { routes, sender } = fx
    const preview = await routes.call(inbox.reviewRoles, {}, sender)
    if ('reason' in preview || !preview.value[0]) throw new Error('Rolle fehlt')
    const decision = { id: 'architekt', token: preview.value[0].token, includeOpen: true as const }
    expect(await routes.call(inbox.reviewRoles, { decision: { ...decision, token: 'a'.repeat(64) } }, sender)).toEqual({
      reason: 'changed'
    })
    expect(await routes.call(inbox.reviewRoles, { decision }, sender)).toEqual({ value: [] })
    expect(await routes.call(inbox.reviewRoles, { decision }, sender)).toEqual({ reason: 'changed' })
  })

  it('bestätigt den Hintergrundbetrieb für die logische Inbox und gibt die Beobachtung wieder frei', async () => {
    const { routes, sender, background, tray, data } = fx
    expect(await routes.call(inbox.background, {}, sender)).toBe('off')
    expect(await routes.call(inbox.background, { enabled: true }, sender)).toBe('on')
    expect(contentIn(data, APP_FILES.inboxBackground)).toEqual({ [id]: true })
    expect(tray.inbox).toHaveBeenLastCalledWith(expect.objectContaining({ roots: 1 }))
    expect(await routes.call(inbox.background, { enabled: false }, sender)).toBe('off')
    expect(background.active()).toBe(false)
  })

  it('verweigert Rollenfreigaben, Hintergrundbetrieb und Diagnose bei Wechsel vor der Bestätigung', async () => {
    const { routes, sender, coordinator, tray, data } = fx
    const resolve = vi.spyOn(coordinator, 'resolve')
    const change = async () => {
      const result = await coordinator.resolve(context)
      if ('reason' in result) throw new Error('Bestätigung fehlt')
      fx.switchRoot()
      return result
    }
    resolve.mockImplementationOnce(change)
    expect(await routes.call(inbox.diagnose, 'check', sender)).toEqual(unavailable)
    vi.spyOn(sender, 'isClosed').mockReturnValue(true)
    expect(await routes.call(inbox.reviewRoles, {}, sender)).toEqual(unavailable)
    expect(await routes.call(inbox.background, { enabled: true }, sender)).toBe('unavailable')
    expect(tray.inbox).not.toHaveBeenCalled()
    expect(contentIn(data, APP_FILES.inboxBackground)).toBeUndefined()
  })

  it('archiviert die alte Unterhaltung am gemeinsamen Stamm erst nach Verlassen der Ansicht', async () => {
    const { routes, sender, status, data, files, current, writer } = fx
    const createdAt = '2020-02-01T10:00:00Z'
    const source = message(4, { createdAt, kind: 'status', expectsResponse: false, isNew: false })
    const view = snapshot([source])
    const thread = view.threads[0]!
    thread.createdAt = createdAt
    const metadata = entryPath('.minimap', 'chats', thread.id, 'thread.md')
    const letter = entryPath('.minimap', 'chats', thread.id, source.id + '.md')
    await files.writeText(root, letter, source.body, 'any')
    const stored = await files.readText(root, letter)
    if ('reason' in stored) throw new Error('Nachricht fehlt')
    thread.messages[0]!.fingerprint = stored.version
    current.mockReturnValue(view)
    status.mockResolvedValue({ ...emptyDeliverySnapshot, journalAvailable: true })
    const change = vi.spyOn(writer, 'change')
    data.setKey(APP_FILES.inboxView, root, { ...initialMemory(), archiveDays: 30 })
    expect(await routes.call(inbox.archiveInactive, thread.id, sender)).toBe(0)
    expect(await routes.call(inbox.archiveInactive, null, sender)).toBe(1)
    expect(change).toHaveBeenCalledWith(
      root,
      { threadId: thread.id, change: { kind: 'archive' } },
      expect.any(Function)
    )
    expect(await files.readText(root, metadata)).toMatchObject({ text: expect.stringContaining('lifecycle: archived') })
  })

  it('prüft den Stamm ohne Ausführung und archiviert ohne Einwilligung keine Unterhaltung', async () => {
    const { routes, sender, status, runtime, current, writer } = fx
    const change = vi.spyOn(writer, 'change')
    expect(await routes.call(inbox.diagnose, 'check', sender)).toMatchObject({
      value: { operation: 'check', agents: 1 }
    })
    expect(status).toHaveBeenCalledWith(root)
    expect(await routes.call(inbox.archiveInactive, null, sender)).toBe(0)
    expect(current).toHaveBeenCalledWith(root)
    expect(change).not.toHaveBeenCalled()
    expect(runtime.provider.authStatus).not.toHaveBeenCalled()
  })
})
