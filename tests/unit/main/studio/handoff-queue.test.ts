import { documentWords } from '@tests/support/studio-document'
import { createHandoffJournal } from '@src/main/adapters/app-data/handoff-journal'
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createHandoffQueue } from '@src/main/studio'
import type { HandoffQueue, HandoffQueueParts } from '@src/main/studio/handoff-queue'
import type { HandoffRequest } from '@src/main/studio/handoff-write'
import { APP_FILES, type AppData, type AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import type { TerminalScreen } from '@src/shared/terminal'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(__dirname, '../../../../fixtures/design-studio/studio')
const prototype = 'pr-01m9fh5nt0garhjtdh'
const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'
const handoff = 'ho-01m9k10000000000aa'
const other = 'ho-01m9k10000000000bb'
const line = '─'.repeat(60)

/** App-Daten im Speicher, mit `update` wie der Adapter. */
function memoryAppData(): AppData & { stored: Map<AppFile, unknown> } {
  const stored = new Map<AppFile, unknown>()
  return {
    stored,
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: (file, key, value) => {
      stored.set(file, { ...(stored.get(file) as object), [key]: value })
      return { ok: true }
    },
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      stored.set(file, JSON.parse(JSON.stringify(next)))
      return { ok: true }
    }
  }
}

/** Der Bildschirm eines `claude attach` mit diesem Text in der Eingabe. */
function promptScreen(input: string): TerminalScreen {
  const rows = [line, `❯ ${input}`.trimEnd(), line]
  return { rows: rows.map((text) => ({ text, solid: text })), cursorRow: 1, cursorColumn: 2 + input.length }
}

/** Ein `claude attach`, das Getipptes zeigt und bei Enter die Eingabe leert. */
function fakeTerminal() {
  const terminal = {
    input: '',
    written: [] as string[],
    screen: async () => promptScreen(terminal.input),
    write(data: string): boolean {
      terminal.written.push(data)
      terminal.input = data === '\r' ? '' : terminal.input + data
      return true
    }
  }
  return terminal
}

interface World {
  env: AbsolutePath
  directory: string
  appData: ReturnType<typeof memoryAppData>
  listed: Record<string, ListedNow | undefined>
  terminals: Record<string, ReturnType<typeof fakeTerminal> | undefined>
  sessions: { id: SessionId; cwd: string; worktree?: string; providerId?: string }[]
}

function queueFor(world: World, extra: Partial<HandoffQueueParts> = {}): HandoffQueue {
  const typing = new Set<SessionId>()
  return createHandoffQueue({
    files,
    journal: createHandoffJournal(world.appData),
    sessionsOf: async () => world.sessions,
    listedNow: async (id) => world.listed[id],
    listedAfresh: async (id) => world.listed[id],
    terminalOf: (id) => world.terminals[id],
    isChanging: () => false,
    beginTyping: (id) => !typing.has(id) && !!typing.add(id),
    endTyping: (id) => void typing.delete(id),
    platform: process.platform === 'win32' ? 'win32' : 'posix',
    words: () => documentWords(),
    now: () => new Date('2026-12-12T10:00:00.000Z'),
    pause: async () => {},
    changed: () => {},
    log: { error: vi.fn() },
    pollMs: 5,
    ...extra
  })
}

const request = (id = handoff, notes = [first, second]): Promise<HandoffRequest> =>
  Promise.all(
    notes.map(async (note, index) => {
      const read = await files.readText(worldEnv, `.minimap/studio/notes/${note}.md` as never)
      if ('reason' in read) throw new Error(read.reason)
      return { note, version: read.version, no: String(index + 1).padStart(2, '0') }
    })
  ).then((items) => ({ id, prototype, instruction: 'Überarbeite die Kundenliste.', items }))

let worldEnv: AbsolutePath
const kunde = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
const free: ListedNow = { status: 'free', location: 'background' }
const running: ListedNow = { status: 'running', location: 'background' }
const handoffFile = (root: string, id = handoff) => join(root, '.minimap/studio/handoffs', `${id}.md`)

describe('Auftrag anlegen und zustellen (Q10, N5, S5, S8)', () => {
  let world: World
  const queues: HandoffQueue[] = []
  const make = (extra?: Partial<HandoffQueueParts>) => {
    const queue = queueFor(world, extra)
    queues.push(queue)
    return queue
  }

  beforeEach(async () => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-handoffs-')))
    const env = absolutePath(join(directory, 'projekt'))
    worldEnv = env
    await mkdir(join(env, '.minimap/studio/notes'), { recursive: true })
    await mkdir(join(env, '.minimap/studio/prototypes'), { recursive: true })
    await cp(join(fixtures, `prototypes/${prototype}.json`), join(env, `.minimap/studio/prototypes/${prototype}.json`))
    for (const note of [first, second])
      await cp(join(fixtures, `notes/${note}.md`), join(env, `.minimap/studio/notes/${note}.md`))
    world = {
      env,
      directory,
      appData: memoryAppData(),
      listed: { [kunde]: free },
      terminals: { [kunde]: fakeTerminal() },
      sessions: [{ id: kunde, cwd: env }]
    }
  })

  afterEach(async () => {
    queues.splice(0).forEach((queue) => queue.dispose())
    await rm(world.directory, { recursive: true, force: true })
  })

  it('schreibt und tippt bei einer alten Zuordnung zu einem Chat nichts', async () => {
    const queue = make({ sessionsOf: async () => [{ id: kunde, kind: 'native', cwd: world.env }] })
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ reason: 'unsupported-session' })
    expect(queue.of(world.env)).toEqual([])
    expect(world.terminals[kunde]!.written).toEqual([])
  })

  it.each(['unbekannt'])('%s ohne Muster der Eingabe: geschlossener Grund, nichts getippt', async (providerId) => {
    const queue = make()
    world.listed[kunde] = running
    await queue.send(world.env, await request(), kunde)
    queue.hold(world.env, handoff)
    world.listed[kunde] = free
    world.sessions = [{ id: kunde, cwd: world.env, providerId }]
    expect(await queue.send(world.env, await request(other), kunde)).toEqual({ reason: 'unsupported-session' })
    expect(await queue.deliver(world.env, handoff)).toEqual({ reason: 'unsupported-session' })
    expect(queue.of(world.env)).toMatchObject([{ id: handoff, state: 'held' }])
    expect(world.terminals[kunde]!.written).toEqual([])
  })

  it('tippt nichts in eine freie Session, die nicht im Terminal der App hängt', async () => {
    world.listed[kunde] = { status: 'free', location: 'terminal' }
    expect(await make().send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'waiting' })
    expect(world.terminals[kunde]!.written).toEqual([])
  })

  it('tippt auch in die Session eines weiteren Kontos von Claude', async () => {
    world.sessions = [{ id: kunde, cwd: world.env, providerId: 'claude:2f0c7f0e-6c1e-4b59-9d6f-0d9f5b1f2a11' }]
    expect(await make().send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'sent' })
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('zweimal „Senden“ an einem zurückgehaltenen Auftrag tippt den Verweis einmal', async () => {
    world.listed[kunde] = running
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    queue.hold(world.env, handoff)
    world.listed[kunde] = free
    await Promise.all([queue.deliver(world.env, handoff), queue.deliver(world.env, handoff)])
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('Session frei: legt die Datei an, tippt den Verweis und Enter; Zustellung „Gesendet“', async () => {
    const queue = make()
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'sent' })
    expect(world.terminals[kunde]!.written).toEqual([
      `Bearbeite den Auftrag .minimap/studio/handoffs/${handoff}.md`,
      '\r'
    ])
    const text = await readFile(handoffFile(world.env), 'utf8')
    expect(text).toContain(`### 01 · ${first}@2`)
    expect(queue.of(world.env)).toMatchObject([{ id: handoff, state: 'sent', session: kunde, notes: [first, second] }])
  })

  it('Doppelklick auf „Senden“: genau eine Datei, genau ein getippter Verweis', async () => {
    const queue = make()
    const wanted = await request()
    const both = await Promise.all([queue.send(world.env, wanted, kunde), queue.send(world.env, wanted, kunde)])
    expect(both.every((result) => 'ok' in result)).toBe(true)
    expect(await readdir(join(world.env, '.minimap/studio/handoffs'))).toEqual([`${handoff}.md`])
    expect(world.terminals[kunde]!.written.filter((data) => data !== '\r')).toHaveLength(1)
    expect(await queue.send(world.env, wanted, kunde)).toEqual({ ok: true, state: 'sent' })
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('Session im Worktree: Auftrag nur dort, der Verweis nennt den Pfad relativ zu ihrem Arbeitsordner', async () => {
    const worktree = join(world.directory, 'projekt.worktrees', 'feature')
    await mkdir(join(worktree, 'app'), { recursive: true })
    world.sessions = [{ id: kunde, cwd: join(worktree, 'app'), worktree }]
    const queue = make()
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'sent' })
    expect(await readFile(handoffFile(worktree), 'utf8')).toContain(`id: ${handoff}`)
    await expect(readdir(join(world.env, '.minimap/studio/handoffs'))).rejects.toThrow()
    expect(world.terminals[kunde]!.written[0]).toBe(`Bearbeite den Auftrag ../.minimap/studio/handoffs/${handoff}.md`)
    expect(queue.of(world.env)[0]).toMatchObject({
      where: 'session',
      path: `../.minimap/studio/handoffs/${handoff}.md`
    })
  })

  it('Session läuft: „Wartet“, und sobald sie frei ist, geht der Auftrag hinaus', async () => {
    world.listed[kunde] = running
    const queue = make()
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'waiting' })
    expect(world.terminals[kunde]!.written).toEqual([])
    world.listed[kunde] = free
    await vi.waitFor(() => expect(queue.of(world.env)[0]?.state).toBe('sent'))
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('braucht dich: wartet ebenso; „Zurückhalten“ bricht ab, auch wenn sie danach frei ist', async () => {
    world.listed[kunde] = { status: 'needs-you', location: 'background' }
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    expect(queue.hold(world.env, handoff)).toEqual({ ok: true, state: 'held' })
    world.listed[kunde] = free
    await new Promise((done) => setTimeout(done, 40))
    expect(world.terminals[kunde]!.written).toEqual([])
    expect(queue.of(world.env)[0]?.state).toBe('held')
  })

  it('ein wartender oder gerade getippter Auftrag gilt für Prototyp und Session als ausstehend, ein zurückgehaltener nicht', async () => {
    world.listed[kunde] = running
    const queue = make()
    const fremd = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ff')
    expect(queue.pending(world.env, prototype, undefined)).toBe(false)
    expect(queue.running()).toBe(0)
    await queue.send(world.env, await request(), kunde)
    expect(queue.pending(world.env, prototype, undefined)).toBe(true)
    // Laufende Arbeit für Beenden und Abschalten des Studios (erweiterungen/36).
    expect(queue.running()).toBe(1)
    expect(queue.running(world.env)).toBe(1)
    expect(queue.running(absolutePath(join(world.directory, 'anders')))).toBe(0)
    expect(queue.pending(world.env, 'pr-01m9fh5nt0garhjtzz', kunde)).toBe(true)
    expect(queue.pending(world.env, 'pr-01m9fh5nt0garhjtzz', fremd)).toBe(false)
    expect(queue.pending(absolutePath(join(world.directory, 'anders')), prototype, kunde)).toBe(false)
    expect(queue.hold(world.env, handoff)).toEqual({ ok: true, state: 'held' })
    expect(queue.pending(world.env, prototype, kunde)).toBe(false)
    expect(queue.running()).toBe(0)
    // Beim Tippen des Verweises: noch ausstehend; nach Enter „Gesendet“, nicht mehr.
    const terminal = world.terminals[kunde]!
    const write = terminal.write.bind(terminal)
    const whileTyping: boolean[] = []
    terminal.write = (data: string) => {
      whileTyping.push(queue.pending(world.env, prototype, undefined))
      return write(data)
    }
    world.listed[kunde] = free
    expect(await queue.deliver(world.env, handoff)).toEqual({ ok: true, state: 'sent' })
    expect(whileTyping).toEqual([true, true])
    expect(queue.pending(world.env, prototype, kunde)).toBe(false)
  })

  it('höchstens ein wartender Auftrag je Session: ein zweiter wird abgelehnt, ohne Datei', async () => {
    world.listed[kunde] = running
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    expect(await queue.send(world.env, await request(other, [second]), kunde)).toEqual({ reason: 'queued' })
    expect(await readdir(join(world.env, '.minimap/studio/handoffs'))).toEqual([`${handoff}.md`])
  })

  it('nach einem Neustart steht ein wartender Auftrag auf „Zurückgehalten“ und geht nie von selbst hinaus', async () => {
    world.listed[kunde] = running
    await make().send(world.env, await request(), kunde)
    queues.splice(0).forEach((queue) => queue.dispose())
    world.listed[kunde] = free
    const restarted = make()
    expect(restarted.of(world.env)[0]?.state).toBe('held')
    await new Promise((done) => setTimeout(done, 40))
    expect(world.terminals[kunde]!.written).toEqual([])
    // Erst „Senden“ des Nutzers stellt ihn zu.
    expect(await restarted.deliver(world.env, handoff)).toEqual({ ok: true, state: 'sent' })
  })

  it('beendete Session: der Auftrag wartet; nach „Fortsetzen und senden“ geht er hinaus, sobald sie in der App frei ist', async () => {
    world.listed[kunde] = undefined
    const terminal = world.terminals[kunde]!
    world.terminals[kunde] = undefined
    const queue = make()
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'waiting' })
    world.listed[kunde] = free
    world.terminals[kunde] = terminal
    expect(await queue.deliver(world.env, handoff)).toEqual({ ok: true, state: 'sent' })
  })

  it('tippt nicht in eine Eingabe, in der schon etwas steht; der Auftrag wartet', async () => {
    world.terminals[kunde]!.input = 'halb getippt'
    const queue = make()
    expect(await queue.send(world.env, await request(), kunde)).toEqual({ ok: true, state: 'waiting' })
    expect(world.terminals[kunde]!.written).toEqual([])
  })

  it('eine inzwischen geänderte Rückmeldung: changed, keine Datei', async () => {
    const wanted = await request()
    wanted.items[0]!.version = 'anders'
    expect(await make().send(world.env, wanted, kunde)).toEqual({ reason: 'changed' })
    await expect(readdir(join(world.env, '.minimap/studio/handoffs'))).rejects.toThrow()
  })

  it('nach dem Anlegen schreibt die App nicht mehr in die Datei: Zurückhalten und Verwerfen ändern nur das Journal', async () => {
    world.listed[kunde] = running
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    const before = await readFile(handoffFile(world.env), 'utf8')
    queue.hold(world.env, handoff)
    expect(queue.discard(world.env, handoff)).toEqual({ ok: true, state: 'discarded' })
    expect(await readFile(handoffFile(world.env), 'utf8')).toBe(before)
    expect(world.appData.stored.get(APP_FILES.studioHandoffs)).toMatchObject({
      [world.env]: { [handoff]: { state: 'discarded', session: kunde } }
    })
  })

  it('scheitert das Journal nach Enter, tippt die App kein zweites Mal', async () => {
    world.listed[kunde] = running
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    const update = world.appData.update
    world.appData.update = () => ({ ok: false, reason: 'io' })
    world.listed[kunde] = free
    expect(await queue.deliver(world.env, handoff)).toEqual({ ok: true, state: 'sent' })
    world.appData.update = update
    await new Promise((done) => setTimeout(done, 40))
    expect(world.terminals[kunde]!.written.filter((data) => data !== '\r')).toHaveLength(1)
    // In diesem Lauf bleibt es „Gesendet“; ein zweites „Senden“ tippt nichts.
    expect(queue.of(world.env)[0]?.state).toBe('sent')
    expect(await queue.deliver(world.env, handoff)).toEqual({ reason: 'gone' })
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('nach gescheitertem Journal und geänderter Vorschau: keine Übernahme der alten Datei, exists', async () => {
    const queue = make()
    const update = world.appData.update
    world.appData.update = () => ({ ok: false, reason: 'io' })
    const wanted = await request()
    expect(await queue.send(world.env, wanted, kunde)).toEqual({ reason: 'failed' })
    world.appData.update = update
    expect(await queue.send(world.env, { ...wanted, instruction: 'Anders.' }, kunde)).toEqual({ reason: 'exists' })
    expect(world.terminals[kunde]!.written).toEqual([])
    expect(queue.of(world.env)).toEqual([])
  })

  it('Journal nicht schreibbar beim Anlegen: Grund failed statt Ausnahme; ein zweites „Senden“ übernimmt die Datei', async () => {
    const queue = make()
    const update = world.appData.update
    world.appData.update = () => ({ ok: false, reason: 'io' })
    const wanted = await request()
    expect(await queue.send(world.env, wanted, kunde)).toEqual({ reason: 'failed' })
    expect(world.terminals[kunde]!.written).toEqual([])
    world.appData.update = update
    expect(await queue.send(world.env, wanted, kunde)).toEqual({ ok: true, state: 'sent' })
    expect(await readdir(join(world.env, '.minimap/studio/handoffs'))).toEqual([`${handoff}.md`])
    expect(world.terminals[kunde]!.written).toHaveLength(2)
  })

  it('nach gescheitertem Journal und geänderter Vorschau: keine Übernahme der alten Datei, exists', async () => {
    const queue = make()
    const update = world.appData.update
    world.appData.update = () => ({ ok: false, reason: 'io' })
    const wanted = await request()
    expect(await queue.send(world.env, wanted, kunde)).toEqual({ reason: 'failed' })
    world.appData.update = update
    expect(await queue.send(world.env, { ...wanted, instruction: 'Anders.' }, kunde)).toEqual({ reason: 'exists' })
    expect(world.terminals[kunde]!.written).toEqual([])
    expect(queue.of(world.env)).toEqual([])
  })

  it('Journal nicht schreibbar bei Zurückhalten, Verwerfen und Senden: Grund failed, nichts geht hinaus', async () => {
    world.listed[kunde] = running
    const queue = make()
    await queue.send(world.env, await request(), kunde)
    const update = world.appData.update
    world.appData.update = () => ({ ok: false, reason: 'io' })
    expect(queue.hold(world.env, handoff)).toEqual({ reason: 'failed' })
    world.listed[kunde] = free
    await new Promise((done) => setTimeout(done, 40))
    expect(world.terminals[kunde]!.written).toEqual([])
    expect(queue.of(world.env)[0]?.state).toBe('held')
    expect(await queue.deliver(world.env, handoff)).toEqual({ reason: 'failed' })
    expect(world.terminals[kunde]!.written).toEqual([])
    expect(queue.discard(world.env, handoff)).toEqual({ reason: 'failed' })
    world.appData.update = update
    expect(queue.of(world.env)[0]?.state).toBe('held')
  })

  it('der Zusteller stirbt nicht an einer Ausnahme; die übrigen Aufträge gehen weiter', async () => {
    const zweite = sid('4f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
    world.sessions.push({ id: zweite, cwd: world.env })
    world.listed = { [kunde]: running, [zweite]: running }
    world.terminals[zweite] = fakeTerminal()
    let broken = true
    const queue = make({
      listedNow: async (id) => {
        if (id === kunde && broken) throw new Error('claude agents')
        return world.listed[id]
      }
    })
    broken = false
    await queue.send(world.env, await request(), kunde)
    await queue.send(world.env, await request(other, [second]), zweite)
    broken = true
    world.listed = { [kunde]: free, [zweite]: free }
    await vi.waitFor(() => expect(queue.of(world.env).find(({ id }) => id === other)?.state).toBe('sent'))
    broken = false
    await vi.waitFor(() => expect(queue.of(world.env).find(({ id }) => id === handoff)?.state).toBe('sent'))
  })

  it('Verwerfen, während der Verweis getippt wird: bleibt verworfen, nicht „Zurückgehalten“', async () => {
    world.listed[kunde] = running
    const queue = make()
    const terminal = world.terminals[kunde]!
    const write = terminal.write.bind(terminal)
    terminal.write = (data: string) => {
      const done = write(data)
      if (data !== '\r') queue.discard(world.env, handoff)
      return done
    }
    await queue.send(world.env, await request(), kunde)
    world.listed[kunde] = free
    expect(await queue.deliver(world.env, handoff)).toEqual({ ok: true, state: 'discarded' })
    expect(terminal.written).not.toContain('\r')
    expect(queue.of(world.env)[0]?.state).toBe('discarded')
  })

  it('die Datei nennt weder Session noch Arbeitsordner der Session', async () => {
    const worktree = join(world.directory, 'projekt.worktrees', 'feature')
    await mkdir(worktree, { recursive: true })
    world.sessions = [{ id: kunde, cwd: worktree, worktree }]
    await make().send(world.env, await request(), kunde)
    const text = await readFile(handoffFile(worktree), 'utf8')
    expect(text).not.toContain(kunde)
    expect(text).not.toContain(world.directory)
    expect(text).not.toMatch(/^(session|run|account|profile)\s*:/m)
  })

  it('Session mit Studio-Werkzeug: der Auftrag bittet um report_result, nicht um die Datei (design-studio/24, S8)', async () => {
    const words = documentWords()
    const queue = make({ resultWay: () => ({ kind: 'tool' }) })
    await queue.send(world.env, await request(), kunde)
    const text = await readFile(handoffFile(world.env), 'utf8')
    expect(text).toContain(words.toolHint)
    expect(text).not.toContain(words.resultHint)
    expect(queue.of(world.env)[0]?.via).toEqual({ kind: 'tool' })
  })

  it('andere Sessions bleiben auf dem Dateiweg, mit Grund (Q15, N15)', async () => {
    const words = documentWords()
    const queue = make({ resultWay: () => ({ kind: 'file', reason: 'not-studio-started' }) })
    await queue.send(world.env, await request(), kunde)
    expect(await readFile(handoffFile(world.env), 'utf8')).toContain(words.resultHint)
    expect(queue.of(world.env)[0]?.via).toEqual({ kind: 'file', reason: 'not-studio-started' })
  })
})
