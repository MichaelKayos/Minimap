/**
 * Pausieren und Notstopp der Inbox bis zum mitgelieferten Agenten (AGENT-3): die echte Zustellung mit ihrem Journal,
 * der Port `AgentChats` darüber und die Laufzeit der Agenten. Der Knopf der Oberfläche und der Tray rufen dieselben
 * Funktionen der Zustellung.
 */
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxCoordinator,
  createInboxDelivery,
  createInboxThreadWriter,
  postFromInbox,
  type InboxDelivery
} from '@src/main/agent-inbox'
import { createAgentRuntime, type AgentRuntime } from '@src/main/agents'
import type { InboxJournal, JournalRefusal, OpenDeliveryJournal } from '@src/main/ports/inbox-journal'
import { inboxAgentChats } from '@src/main/ipc/plugins/inbox/agent-chats'
import type { TurnInput } from '@src/shared/agent-provider'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import { SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_ID } from '@src/shared/agent-profiles/shipped-agent'
import { shippedAgent } from '@src/shared/agents/shipped'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'

const { replies, faults } = messages().agentMessages.shipped

describe('Pause und Notstopp erreichen den mitgelieferten Agenten', () => {
  let base: string
  let coordinator: ReturnType<typeof createInboxCoordinator>
  let app: ReturnType<typeof start>
  const writer = createInboxThreadWriter(files)
  const log = { error: vi.fn() }
  /** Wie das Journal der Zustellung eines Ordners seine nächste Zeile speichert; ohne Eintrag wie immer. */
  const saving = new Map<AbsolutePath, () => Promise<void>>()
  const releases: (() => void)[] = []
  /** Das Journal der Zustellung lässt sich nicht öffnen. */
  let refused: false | JournalRefusal['reason'] | 'busy' = false
  const changed = vi.fn()
  const openJournal: OpenDeliveryJournal = async (root) => {
    if (refused) return { reason: refused }
    const journal = await coordinator.openDelivery(root)
    if ('reason' in journal) return journal
    const append: InboxJournal['append'] = async (...line) => {
      try {
        await saving.get(root)?.()
      } catch {
        return { reason: 'unavailable' }
      }
      return journal.append(...line)
    }
    return { lines: journal.lines, append, close: () => journal.close() }
  }

  /** Zustellung und Laufzeit wie nach einem Start der App, über denselben Dateien. */
  function start() {
    const turns: { input: TurnInput; signal: AbortSignal; finish(body: string): void }[] = []
    const delivery: InboxDelivery = createInboxDelivery({
      openJournal,
      watchInbox: () => ({ read: async () => snapshot([message(1)]), dispose: () => undefined }),
      provider: { authStatus: async () => 'signed-in' },
      now: Date.now,
      uuid: () => crypto.randomUUID(),
      log
    })
    const chats = inboxAgentChats({ coordinator, files, delivery })
    const runtime: AgentRuntime = createAgentRuntime({
      chats: () => chats,
      files,
      journalName: async () => 'j1',
      operations: { read: async () => ({ text: 'Board' }) },
      thoughts: {
        connected: async () => true,
        turns: {
          async *startTurn(input, signal) {
            const body = await new Promise<string | undefined>((resolve) => {
              turns.push({ input, signal, finish: resolve })
              signal.addEventListener('abort', () => resolve(undefined), { once: true })
            })
            yield body === undefined
              ? { kind: 'failure', reason: 'canceled' }
              : { kind: 'result', decision: { kind: 'reply', body } }
          }
        },
        reserve: () => ({ dispose: () => undefined }),
        access: () => undefined,
        promptText: catalogueTexts('de')
      },
      definitions: () => [shippedAgent],
      activation: () => undefined,
      changed,
      now: Date.now,
      uuid: () => crypto.randomUUID(),
      log
    })
    return { turns, delivery, chats, runtime }
  }

  beforeEach(async () => {
    saving.clear()
    refused = false
    vi.clearAllMocks()
    base = await realpath(await mkdtemp(join(tmpdir(), 'agent-pause-')))
    coordinator = createInboxCoordinator({
      host: inboxHost((...names) => absolutePath(join(base, 'userdata', ...names))),
      desktop: true,
      gitFiles,
      listWorktrees: async () => ({ value: '' }),
      trackedInbox: async () => ({ value: '' }),
      writer,
      files
    })
    app = start()
  })
  afterEach(async () => {
    for (const release of releases.splice(0)) release()
    app.runtime.dispose()
    await app.delivery.shutdown()
    await coordinator.dispose()
    // Das Journal des Agenten schreibt seine letzte Zeile vielleicht noch.
    await rm(base, { recursive: true, force: true, maxRetries: 5 })
  })

  /** Ein offenes Fenster: Die Zustellung verfolgt den Ordner, und der Agent liest seine Chats. */
  async function open(name: string): Promise<AbsolutePath> {
    const root = absolutePath(join(base, name))
    await mkdir(root)
    app.runtime.environmentOpened(root)
    app.delivery.subscribe(root, () => undefined)
    return root
  }
  async function ask(root: AbsolutePath, body: string) {
    const posted = await postFromInbox(
      { context: root, writer, coordinator, snapshot: { ...snapshot([]), profiles: [] }, live: () => true },
      { to: [SHIPPED_AGENT_ADDRESS], body, kind: 'question', mode: 'addressed', expectsResponse: true, references: [] }
    )
    if ('reason' in posted) throw new Error(posted.reason)
    app.runtime.messageReceived(root)
    return posted.id
  }
  const answers = async (root: AbsolutePath) => {
    const resolved = await coordinator.resolve(root)
    const state = 'value' in resolved ? await coordinator.inspectCurrent(resolved.value) : resolved
    if ('reason' in state) throw new Error(state.reason)
    const all = state.value.inventory.threads.flatMap((thread) => thread.messages)
    return all.flatMap(({ from, body }) => (from === SHIPPED_AGENT_ADDRESS ? [body.trim()] : []))
  }
  const paused = { ...defaultDeliverySettings, paused: true }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 100))

  it('beendet mit dem Notstopp die Gedanken aller Ordner; nach dem Fortsetzen läuft in einem nur das Wartende', async () => {
    const [here, there] = [await open('eins'), await open('zwei')]
    await ask(here, 'Hier?')
    await ask(there, 'Dort?')
    await vi.waitFor(() => expect(app.turns).toHaveLength(2))
    // „Notstopp“ im Fenster eines Ordners und im Tray ist dieselbe Funktion.
    expect(await app.delivery.manage(here, { action: 'emergency' })).toEqual({ ok: true })
    expect(app.turns.map(({ signal }) => signal.aborted)).toEqual([true, true])
    const stopped = replies.thoughtFailed(faults.canceled)
    await vi.waitFor(async () => expect([await answers(here), await answers(there)]).toEqual([[stopped], [stopped]]))
    await ask(here, 'Und jetzt hier?')
    await ask(there, 'Und jetzt dort?')
    await settled()
    expect(app.turns).toHaveLength(2)
    await app.delivery.configure(here, defaultDeliverySettings)
    await vi.waitFor(() => expect(app.turns).toHaveLength(3))
    await settled()
    expect(app.turns.slice(2).map(({ input }) => input.cwd)).toEqual([here])
  })

  /** Hält das Speichern in diesem Ordner an, bis der Test es freigibt, spätestens an seinem Ende. */
  function hold(root: AbsolutePath) {
    let release = (): void => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    saving.set(root, () => held)
    releases.push(release)
    return () => {
      saving.delete(root)
      release()
    }
  }
  const running = () => app.turns.flatMap(({ input, signal }) => (signal.aborted ? [] : [input.cwd]))
  /** Wie oft jeder Gedanke seinen Abbruch bekam. */
  function countAborts() {
    const counts = app.turns.map(() => 0)
    for (const [at, { signal }] of app.turns.entries())
      signal.addEventListener('abort', () => (counts[at] = counts[at]! + 1))
    return counts
  }

  it('bricht mit dem Notstopp sofort überall ab, auch wenn ein Ordner beim Speichern hängt, und startet dort nichts', async () => {
    const [here, there] = [await open('eins'), await open('zwei')]
    await ask(here, 'Hier?')
    await ask(there, 'Dort?')
    await vi.waitFor(() => expect(app.turns).toHaveLength(2))
    const aborts = countAborts()
    const release = hold(there)
    const result = app.delivery.emergency()
    expect(running()).toEqual([])
    const stopped = [replies.thoughtFailed(faults.canceled)]
    await vi.waitFor(async () => expect([await answers(here), await answers(there)]).toEqual([stopped, stopped]))
    await ask(there, 'Und jetzt?')
    // Ein zweiter Druck auf den Knopf bricht nichts noch einmal ab.
    const again = app.delivery.emergency()
    await settled()
    expect(app.turns).toHaveLength(2)
    release()
    expect([await result, await again]).toEqual([{ ok: true }, { ok: true }])
    await settled()
    expect(app.turns).toHaveLength(2)
    expect(aborts).toEqual([1, 1])
    await app.delivery.configure(there, defaultDeliverySettings)
    await vi.waitFor(() => expect(running()).toEqual([there]))
  })

  it('bricht mit dem Notstopp auch ab, bevor die eigene Warteschlange so weit ist, und setzt danach fort', async () => {
    const root = await open('eins')
    await ask(root, 'Hier?')
    await vi.waitFor(() => expect(app.turns).toHaveLength(1))
    const aborts = countAborts()
    const release = hold(root)
    const before = app.delivery.configure(root, { ...defaultDeliverySettings, concurrent: 1 })
    const result = app.delivery.manage(root, { action: 'emergency' })
    expect(running()).toEqual([])
    await ask(root, 'Und jetzt?')
    await settled()
    expect(app.turns).toHaveLength(1)
    // Das Fortsetzen wartet schon hinter dem Notstopp; die Sperre im Speicher darf es nicht überdauern.
    const resumed = app.delivery.configure(root, defaultDeliverySettings)
    release()
    expect([await before, await result, await resumed]).toEqual([{ ok: true }, { ok: true }, { ok: true }])
    await vi.waitFor(() => expect(running()).toEqual([root]))
    await settled()
    expect(app.turns).toHaveLength(2)
    expect(aborts).toEqual([1])
  })

  it('stoppt auch dort, wo sich die Pause nicht speichern lässt, und beginnt dort nichts Neues', async () => {
    const root = await open('eins')
    await ask(root, 'Hier?')
    await vi.waitFor(() => expect(app.turns).toHaveLength(1))
    saving.set(root, () => Promise.reject(new Error('Kein Platz')))
    expect(await app.delivery.emergency()).toEqual({ reason: 'unavailable' })
    expect(app.turns[0]!.signal.aborted).toBe(true)
    await vi.waitFor(async () => expect(await answers(root)).toHaveLength(1))
    // Wie die Turns der Zustellung: Ohne ihr Journal beginnt nichts, bis die App neu startet.
    await ask(root, 'Und jetzt?')
    await settled()
    expect(app.turns).toHaveLength(1)
  })

  it('bleibt nach einem Neustart pausiert, auch bevor die Zustellung den Ordner kennt, und setzt von selbst fort', async () => {
    const root = await open('eins')
    await vi.waitFor(async () => expect(await app.delivery.configure(root, paused)).toEqual({ ok: true }))
    await ask(root, 'Hier?')
    app.runtime.dispose()
    await app.delivery.shutdown()
    app = start()
    app.runtime.environmentOpened(root)
    await settled()
    expect(app.turns).toEqual([])
    app.delivery.subscribe(root, () => undefined)
    await settled()
    expect(app.turns).toEqual([])
    await app.delivery.configure(root, defaultDeliverySettings)
    await vi.waitFor(() => expect(app.turns).toHaveLength(1))
    app.turns[0]!.finish('Das Board.')
    await vi.waitFor(async () => expect(await answers(root)).toEqual(['Das Board.']))
    expect(app.turns).toHaveLength(1)
  })

  describe('Journal der Zustellung nicht verfügbar (AGENT-25)', () => {
    const overview = async (root: AbsolutePath) => (await app.runtime.overview(root))[0]
    const halted = { status: 'halted', halted: 'delivery-journal-unavailable' }
    const logged = () => log.error.mock.calls.filter(([, detail]) => detail === halted.halted)

    it('bleibt angehalten und nennt den Grund einmal im Protokoll, wenn sich das Journal nicht öffnen lässt', async () => {
      refused = 'unavailable'
      const root = await open('eins')
      await ask(root, 'Hier?')
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(halted))
      await vi.waitFor(() => expect(logged()).toHaveLength(1))
      expect(changed).toHaveBeenCalled()
      await ask(root, 'Und jetzt?')
      await settled()
      expect(app.turns).toEqual([])
      expect(logged()).toHaveLength(1)
      refused = false
      // Nach einem Neustart ist das Journal wieder da: Alles Wartende läuft.
      app.runtime.dispose()
      await app.delivery.shutdown()
      app = start()
      app.runtime.environmentOpened(root)
      app.delivery.subscribe(root, () => undefined)
      await vi.waitFor(() => expect(app.turns).toHaveLength(2))
      expect(await overview(root)).toMatchObject({ status: 'thinking' })
      expect(await overview(root)).not.toHaveProperty('halted')
    })

    it('meldet den Grund, sobald eine Zeile nicht ins Journal ging, auch neben einem laufenden Gedanken', async () => {
      const root = await open('eins')
      await ask(root, 'Hier?')
      await vi.waitFor(() => expect(app.turns).toHaveLength(1))
      saving.set(root, () => Promise.reject(new Error('Kein Platz')))
      changed.mockClear()
      expect(await app.delivery.configure(root, paused)).toEqual({ reason: 'unavailable' })
      await vi.waitFor(() => expect(logged()).toHaveLength(1))
      expect(changed).toHaveBeenCalled()
      expect(await overview(root)).toMatchObject({ status: 'thinking', halted: halted.halted })
      app.turns[0]!.finish('Das Board.')
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(halted))
    })

    it('verwechselt das nicht mit einer Pause oder mit einem Ordner, den die Zustellung noch nicht kennt', async () => {
      const root = absolutePath(join(base, 'eins'))
      await mkdir(root)
      app.runtime.environmentOpened(root)
      expect(await overview(root)).not.toHaveProperty('halted')
      app.delivery.subscribe(root, () => undefined)
      expect(await app.delivery.configure(root, paused)).toEqual({ ok: true })
      expect(await overview(root)).not.toHaveProperty('halted')
      expect(logged()).toEqual([])
    })
  })

  describe('Journal der Zustellung nur gerade gesperrt (AGENT-35)', () => {
    const overview = async (root: AbsolutePath) => (await app.runtime.overview(root))[0]
    const waits = { status: 'halted', halted: 'delivery-waiting' }
    const logged = () => log.error.mock.calls.filter(([, detail]) => detail === waits.halted)

    it('nennt die Sperre einmal im Protokoll, öffnet das Journal von selbst und antwortet dann', async () => {
      refused = 'busy'
      const root = await open('eins')
      await ask(root, 'Hier?')
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(waits))
      // Auch der nächste Versuch wird abgewiesen.
      await new Promise((resolve) => setTimeout(resolve, 1_500))
      expect(await overview(root)).toMatchObject(waits)
      expect(app.turns).toEqual([])
      expect(logged()).toHaveLength(1)
      refused = false
      await vi.waitFor(() => expect(app.turns).toHaveLength(1), { timeout: 5_000 })
      expect(await overview(root)).not.toHaveProperty('halted')
    }, 15_000)

    it('ein beschädigtes Journal bleibt auch nach einer Sperre endgültig zu', async () => {
      refused = 'busy'
      const root = await open('eins')
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(waits))
      refused = 'damaged'
      const halted = { status: 'halted', halted: 'delivery-journal-unavailable' }
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(halted), { timeout: 5_000 })
      refused = false
      app.delivery.subscribe(root, () => undefined)
      await new Promise((resolve) => setTimeout(resolve, 2_500))
      expect(await overview(root)).toMatchObject(halted)
    }, 15_000)

    it('ein Notstopp während der Sperre gilt danach als Pause, bis der Nutzer fortsetzt', async () => {
      refused = 'busy'
      const root = await open('eins')
      await ask(root, 'Hier?')
      await vi.waitFor(async () => expect(await overview(root)).toMatchObject(waits))
      expect(await app.delivery.emergency()).toEqual({ reason: 'unavailable' })
      refused = false
      await vi.waitFor(async () => expect((await app.delivery.read(root)).journalAvailable).toBe(true), {
        timeout: 5_000
      })
      await settled()
      expect((await app.delivery.read(root)).settings.paused).toBe(true)
      expect(app.turns).toEqual([])
      await app.delivery.configure(root, defaultDeliverySettings)
      await vi.waitFor(() => expect(app.turns).toHaveLength(1))
    }, 15_000)
  })

  it('nennt die Pause eines Chats und eine unter seiner Kennung, und meldet nur Änderungen daran', async () => {
    const root = await open('eins')
    const state = async (id: string) => (await app.chats.paused(root, SHIPPED_AGENT_ID))(id)
    const { threadId: chat } = message(1)
    // Vor dem ersten Lesen des Journals gilt alles als pausiert.
    await vi.waitFor(async () => expect(await state(chat)).toBe(false))
    const changed = vi.fn()
    app.chats.follow({ changed, emergency: () => undefined })
    await app.delivery.configure(root, { ...defaultDeliverySettings, concurrent: 1 })
    const before = changed.mock.calls.length
    await app.delivery.configure(root, { ...defaultDeliverySettings, concurrent: 2 })
    expect(changed).toHaveBeenCalledTimes(before)
    expect(await app.delivery.pauseThread(root, chat, true)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledTimes(before + 1)
    expect([await state(chat), await state('anderer')]).toEqual([true, false])
    await app.delivery.manage(root, { action: 'agent', recipient: SHIPPED_AGENT_ID, paused: true })
    expect(changed).toHaveBeenCalledTimes(before + 2)
    expect(await state('anderer')).toBe(true)
    expect(changed).toHaveBeenLastCalledWith(root)
  })
})
