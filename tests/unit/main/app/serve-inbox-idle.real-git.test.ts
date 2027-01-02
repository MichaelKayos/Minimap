/**
 * Was die Inbox eines offenen Projekts am Server in Ruhe liest (remote-control/504, 538): über echtem Git und echten
 * Dateien, mit angehaltener Uhr. Gezählt sind die Aufrufe der Ports für Dateien, Git-Dateien und Git.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentProject, countedCalls, minimapOver } from './serve-inbox.testutil'

const PROJECT = 'agent:pruefer'
const pause = setTimeout
/** Der echte Ablauf der Dateizugriffe, während die Uhr der App steht. */
const real = (ms: number) => new Promise<void>((resolve) => void pause(resolve, ms))

describe('Inbox in Ruhe', { timeout: 120_000 }, () => {
  let reads: ReturnType<typeof countedCalls>
  beforeEach(() => {
    reads = countedCalls()
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
      shouldAdvanceTime: true
    })
  })
  afterEach(() => void vi.useRealTimers())

  async function settled(): Promise<void> {
    for (let calm = 0; calm < 3; calm = reads.busy() ? 0 : calm + 1) await real(2)
  }
  /** Lässt die Uhr der App `seconds` weiterlaufen und wartet nach jeder halben Sekunde, bis alles gelesen ist. */
  async function pass(seconds: number): Promise<void> {
    for (let step = 0; step < seconds * 2; step++) {
      await vi.advanceTimersByTimeAsync(500)
      await settled()
    }
  }
  const minute = async () => {
    reads.reset()
    await pass(240)
    return { total: reads.total() / 4, calls: Object.fromEntries(reads.calls) }
  }

  /** Ein Projekt mit einer beantworteten Nachricht: Ab da gleicht die Zustellung im Takt ab. */
  async function answered() {
    const project = await agentProject()
    const server = await minimapOver(project, reads)
    await server.approve('pruefer', 'bauer')
    const open = server.serve()
    const chat = await server.begin(PROJECT)
    await server.started(1)
    server.turns[0]!.end()
    await server.shows(chat, [])
    return { project, server, chat, open }
  }

  /** Eine Unterhaltung im alten Format; nur ein Profil im alten Format bekommt darin Aufträge. */
  async function oldChat(root: string): Promise<string> {
    const chat = crypto.randomUUID()
    const folder = join(root, '.minimap', 'chats', chat)
    await mkdir(folder, { recursive: true })
    const head = `schema_version: 1\nid: ${chat}\ntitle: Alt\ncreated_at: 2026-12-11T10:00:00Z\ncreated_by: human:owner`
    await writeFile(join(folder, 'thread.md'), `---\n${head}\nparticipants: [human:owner, ${PROJECT}]\n---\n`)
    const agent = join(root, '.minimap', 'agents', 'pruefer.md')
    await writeFile(agent, (await readFile(agent, 'utf8')).replace('schema_version: 2', 'schema_version: 1'))
    return chat
  }

  it('ohne Fenster liest sie höchstens den Stand des Checkouts', async () => {
    const { server } = await answered()
    const window = server.window()
    await pass(130)
    const shown = await minute()
    window.dispose()
    await pass(130)
    const calm = await minute()
    expect(Object.keys(calm.calls).filter((name) => !name.startsWith('gitFiles.'))).toEqual([])
    expect(calm.total).toBeLessThanOrEqual(20)
    expect(shown.total).toBeGreaterThan(10 * calm.total)
  })

  it('verliert nichts: Was der Wächter nicht meldete, zeigt das nächste Lesen', async () => {
    const { project, server, chat } = await answered()
    await pass(260)
    const file = join(project.root, '.minimap', 'chats', chat, 'thread.md')
    await writeFile(file, (await readFile(file, 'utf8')).replace(/^title: .*$/m, 'title: Umbenannt'))
    expect((await server.read(chat)).glance.title).toBe('Umbenannt')
  })

  it('bemerkt einen Wechsel des Branchs ohne Fenster nach höchstens 30 s', async () => {
    const { project } = await answered()
    await pass(130)
    await project.inRepo('checkout', '-b', 'anderer')
    reads.reset()
    await pass(32)
    expect(reads.calls.get('files.list')).toBeGreaterThan(0)
  })

  it('zeigt am Handy auch in Ruhe, was sich seither entschied, und startet auf den Tipp', async () => {
    const project = await agentProject()
    const server = await minimapOver(project, reads)
    await server.approve('pruefer')
    server.serve()
    const chat = await server.begin(PROJECT, 'Bitte nachsehen.', ['agent:bauer'])
    await server.started(1)
    server.turns[0]!.end({ kind: 'delegate', target: 'agent:bauer', body: 'Bau das.' })
    await server.shows(chat, [{ state: 'blocked', why: 'rights' }])
    await pass(130)
    await server.approve('bauer')
    await server.shows(chat, [{ state: 'approval', actions: ['run'] }])
    expect(server.turns).toHaveLength(1)
    const { id } = (await server.read(chat)).orders[0]!
    expect(await server.act({ kind: 'order', chat, order: id, action: 'run' })).toEqual({ value: { chat } })
    await server.started(2)
  })

  it.each([
    ['ein Agent des Projekts', PROJECT],
    ['der mitgelieferte Agent', 'agent:assistant']
  ])('%s: Gesendetes beginnt genau einmal, auch wenn der Wächter es verpasst, und danach ist Ruhe', async (_, to) => {
    const { project, server } = await answered()
    const chat = await server.begin(to, 'Erste Frage.')
    await server.started(2)
    server.turns[1]!.end()
    await server.shows(chat, [])
    await pass(260)
    // Weder ein Ereignis noch jemand, der danach liest.
    const move = { kind: 'send', chat, to, body: 'Und jetzt?' } as const
    const act = () => server.chats.act({ root: project.root, key: 'a'.repeat(36), move })
    expect(await act()).toEqual({ value: { chat } })
    // Auf den Start warten statt auf die Uhr: Auf langsamer Platte schreibt das Journal noch, wenn sie schon weiter ist.
    await server.started(3)
    server.turns[2]!.end()
    await pass(260)
    expect((await minute()).total).toBeLessThanOrEqual(20)
    expect(server.turns).toHaveLength(3)
  })

  it('im alten Format beginnt Gesendetes genau einmal, auch wenn Git den Ordner danach sperrt und der Branch wechselt', async () => {
    const { project, server } = await answered()
    const chat = await oldChat(project.root)
    server.seen()
    await pass(5)
    const move = { kind: 'send', chat, to: PROJECT, body: 'Und jetzt?' } as const
    const sent = await server.chats.act({ root: project.root, key: 'a'.repeat(36), move })
    const lock = join(project.root, '.git', 'index.lock')
    await writeFile(lock, '')
    expect(sent).toEqual({ value: { chat } })
    await pass(1)
    await rm(lock)
    await server.started(2)
    server.turns[1]!.end()
    await server.shows(chat, [])
    await project.inRepo('checkout', '-b', 'anderer')
    await pass(130)
    expect(server.turns).toHaveLength(2)
  })

  it('was im alten Format vor einem Neustart liegen blieb, beginnt erst auf „Starten“ und auch bei zwei Tipps genau einmal', async () => {
    const project = await agentProject()
    const before = await minimapOver(project, reads)
    await before.approve('pruefer')
    const chat = await oldChat(project.root)
    await before.approve('pruefer')
    // Der Ordner ist nicht offen: Die Nachricht steht da, und niemand stellt sie zu.
    const sent = await before.act({ kind: 'send', chat, to: PROJECT, body: 'Liegt.' })
    expect(sent).toEqual({ value: { chat } })
    await before.end()
    const server = await minimapOver(project, reads)
    server.serve()
    await pass(40)
    await server.shows(chat, [{ state: 'approval', actions: ['run'] }])
    expect(server.turns).toHaveLength(0)
    const { id } = (await server.read(chat)).orders[0]!
    const tap = () => server.act({ kind: 'order', chat, order: id, action: 'run' })
    await Promise.all([tap(), tap()])
    await server.started(1)
    server.turns[0]!.end()
    await server.shows(chat, [])
    await tap()
    await pass(40)
    expect(server.turns).toHaveLength(1)
  })

  it('Gesendetes beginnt auch kurz nach einem Wechsel des Branchs, den in der Ruhe noch niemand bemerkte', async () => {
    const { project, server, chat } = await answered()
    await pass(260)
    await project.inRepo('checkout', '-b', 'anderer')
    const move = { kind: 'send', chat, to: PROJECT, body: 'Und jetzt?' } as const
    await server.chats.act({ root: project.root, key: 'a'.repeat(36), move })
    await server.started(2)
    await pass(40)
    expect(server.turns).toHaveLength(2)
  })

  it('ein eigener Auftrag, der nicht beginnen darf, kostet nur den Takt der Zustellung und beginnt nach der Freigabe', async () => {
    const project = await agentProject()
    const server = await minimapOver(project, reads)
    server.serve()
    const chat = await server.begin(PROJECT)
    await server.shows(chat, [{ state: 'blocked', why: 'rights' }])
    await pass(130)
    // Je Takt, alle 30 s: gemessen 91 Aufrufe, mit Vollabgleich und schnellem Blick auf HEAD 152. In vier Minuten sind es
    // acht Takte und auf einem langsamen Rechner, wo die Uhr nebenher weiterläuft, auch neun. Die Grenze von 100 je Takt
    // sind bei acht Takten in vier Minuten 200 je Minute.
    const { total, calls } = await minute()
    const beats = calls['git.trackedInbox'] ?? 0
    expect(beats).toBeGreaterThanOrEqual(7)
    expect(beats).toBeLessThanOrEqual(9)
    expect((total * 4) / beats).toBeLessThanOrEqual(100)
    await server.approve('pruefer')
    await pass(35)
    await server.started(1)
    await pass(35)
    expect(server.turns).toHaveLength(1)
  })
})
