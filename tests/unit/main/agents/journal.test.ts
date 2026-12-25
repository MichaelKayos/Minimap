/** Das Journal bleibt lesbar: jede Zahl von Chats, jede Länge eines Textes, je mit Neustart danach. */
import { describe, expect, it } from 'vitest'
import { apply, replay, type JournalEntry, type PlannedEffect, type World } from '@src/shared/agents/world'
import type { SessionId } from '@src/shared/brands'
import { openAgentJournal } from '@src/main/agents/journal'
import { memoryFiles } from '@tests/fakes/memory-files'
import { agentBench, answer, ROOT } from './runtime-bench.testutil'

const PATH = '.minimap/agents/assistant/journal/j1.jsonl'
const settle = async () => {
  for (let turn = 0; turn < 200; turn++) await Promise.resolve()
}
type Bench = ReturnType<typeof agentBench>
/** Bis `done` gilt; viele Chats zugleich brauchen viele Runden. Gilt es nie, sagt das die nächste Erwartung. */
async function settleUntil(done: () => boolean) {
  for (let round = 0; round < 500 && !done(); round++) await settle()
  await settle()
}
const size = (bench: Bench) => bench.files.contents().get(PATH)!.length

/** Kennungen so lang wie die der Inbox. */
const idOf = (kind: 'c' | 'm' | 'a', index: number) =>
  `${kind}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

async function ask(bench: Bench, id: string, chat: string, text: string) {
  bench.write(id, `Frage ${id}`, chat)
  await settle()
  bench.turns.at(-1)?.finish(answer(text))
  await settle()
}

async function restarted(bench: Bench) {
  bench.runtime.dispose()
  bench.restart().environmentOpened(ROOT)
  await settle()
}

/** Das Journal nach `count` beantworteten Nachrichten reihum in `chats` Chats, ohne ein gekürztes Weltbild. */
async function answered(chats: number, count: number, text: string): Promise<string> {
  const source = agentBench()
  source.runtime.environmentOpened(ROOT)
  await ask(source, 'frage-x', 'chat-x', text)
  const exchange = `${source.journal()[0]!.lines.join('\n')}\n`
  return Array.from({ length: count }, (_, index) =>
    exchange.replaceAll('frage-x', idOf('a', index)).replaceAll('chat-x', idOf('c', index % chats))
  ).join('')
}

describe('Größe des Journals', () => {
  // `before` Nachrichten stehen schon im Journal, damit der Test kurz bleibt; mit den weiteren wüchse es über 2 MiB.
  it.each([
    { chats: 30, text: 'a'.repeat(4_000), before: 0, count: 170 },
    { chats: 60, text: 'a'.repeat(1_500), before: 330, count: 90 },
    { chats: 40, text: 'a'.repeat(500), before: 720, count: 80 },
    { chats: 30, text: 'ä😀'.repeat(700), before: 100, count: 60 }
  ])('antwortet in $chats Chats weiter, auch nach einem Neustart (Fall %#)', async (given) => {
    const { chats, text, before, count } = given
    const files = memoryFiles(before ? { [PATH]: await answered(chats, before, text) } : {})
    const bench = agentBench({ files })
    bench.state.hidesAnswered = true
    bench.runtime.environmentOpened(ROOT)
    for (let index = 0; index < count; index++) await ask(bench, idOf('m', index), idOf('c', index % chats), text)
    expect(bench.replies).toHaveLength(count)
    expect(size(bench)).toBeLessThan(1024 * 1024)

    await restarted(bench)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    await ask(bench, 'danach', idOf('c', 0), 'Da')
    expect(bench.turns).toHaveLength(count + 1)
    expect(bench.replies.at(-1)).toMatchObject({ message: 'danach', text: 'Da' })
  })

  it('macht ein Journal über der alten Grenze wieder nutzbar, ohne eine beantwortete Nachricht zu wiederholen', async () => {
    const old = await answered(3, 6, 'x'.repeat(190_000))
    expect(old.length).toBeGreaterThan(2 * 1024 * 1024)
    const bench = agentBench({ files: memoryFiles({ [PATH]: old }) })
    bench.runtime.environmentOpened(ROOT)
    bench.write(idOf('a', 0), 'Alt', idOf('c', 0))
    await ask(bench, 'm2', 'c1', 'Zwei')
    expect(bench.replies.map(({ message }) => message)).toEqual(['m2'])
    expect(size(bench)).toBeLessThan(1024 * 1024)
  })
})

describe('Länge eines Textes', () => {
  it.each([
    ['200.001 Zeichen', 'a'.repeat(200_001)],
    ['200.001 Mehrbyte-Zeichen', 'ä'.repeat(200_001)]
  ])('stellt eine Antwort mit %s ganz zu und kommt nach dem Neustart wieder', async (_name, long) => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    await ask(bench, 'm1', 'c1', long)
    expect(bench.replies.map(({ text }) => text === long)).toEqual([true])
    await restarted(bench)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    expect(bench.turns).toHaveLength(1)
    await ask(bench, 'm2', 'c1', 'Zwei')
    expect(bench.replies.at(-1)).toMatchObject({ message: 'm2', text: 'Zwei' })
  })

  it('liest auch nach einer zu langen Ansicht und einer zu langen Nachricht wieder', async () => {
    const bench = agentBench()
    Object.assign(bench.state, { brain: false, view: 'ö'.repeat(300_000) })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1', '😀'.repeat(150_000))
    await settle()
    expect(bench.replies).toHaveLength(1)
    await restarted(bench)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    expect(bench.replies).toHaveLength(1)
  })

  it('liest eine zu lange Zeile aus einem früheren Stand gekürzt', async () => {
    const at = 1
    const input = {
      type: 'message',
      chat: 'c1',
      message: 'm1',
      text: 'a'.repeat(200_001),
      environment: ROOT,
      brain: true
    }
    const old = JSON.stringify({ kind: 'tick', at, input, effects: [], steps: [] })
    const journal = await openAgentJournal(memoryFiles({ [PATH]: `${old}\n` }), ROOT, 'assistant', 'j1')
    if ('reason' in journal) throw new Error(journal.reason)
    expect(journal.world.chats['c1']!.messages[0]!.text).toMatch(/^a+\n\[…\]\na+$/)
  })
})

describe('Volles Journal', () => {
  const message = (index: number, environment: string): JournalEntry => ({
    kind: 'tick',
    at: 1,
    input: {
      type: 'message',
      chat: `c${index}`,
      message: `m${index}`,
      text: 'a'.repeat(200_000),
      environment,
      brain: true
    },
    effects: [],
    steps: []
  })

  const filled = (count: number) =>
    memoryFiles({
      [PATH]: Array.from({ length: count }, (_, index) => `${JSON.stringify(message(index, ROOT))}\n`).join('')
    })

  it('nimmt keine neue Nachricht mehr an, wenn nur Offenes darin steht, und bleibt lesbar', async () => {
    const files = filled(40)
    const opened = await openAgentJournal(files, ROOT, 'assistant', 'j1')
    if ('reason' in opened) throw new Error(opened.reason)
    let { world } = opened
    expect(await opened.append(message(40, ROOT), world)).toBe('written')
    world = apply(world, message(40, ROOT))
    expect(await opened.append(message(41, ROOT), world)).toBe('full')
    // Das Ende von Begonnenem findet noch Platz, und nichts Offenes fehlt.
    const ended = { type: 'effect-ended', chat: 'c0', effectId: 'x', value: 'b'.repeat(200_000) } as const
    expect(await opened.append({ kind: 'tick', at: 2, input: ended, effects: [], steps: [] }, world)).toBe('written')
    const again = await openAgentJournal(files, ROOT, 'assistant', 'j1')
    if ('reason' in again) throw new Error(again.reason)
    expect(Object.keys(again.world.chats)).toHaveLength(41)
  })

  it('hält den Agenten nicht an, wenn eine Nachricht keinen Platz findet', async () => {
    const bench = agentBench({ files: filled(45) })
    bench.runtime.environmentOpened(ROOT)
    bench.write('neu')
    await settle()
    expect(bench.turns).toEqual([])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
  })
})

/** Wie `memoryFiles`, nur ohne Prüfsummen und Bytes je Schreiben: Hier wird eine große Datei sehr oft ersetzt. */
function lightFiles(): ReturnType<typeof memoryFiles> {
  const files = memoryFiles({})
  let journal: string | undefined
  return {
    ...files,
    contents: () => new Map([...files.contents(), ...(journal ? [[PATH, Buffer.from(journal)] as const] : [])]),
    async readText() {
      return journal === undefined ? { reason: 'missing' as const } : { text: journal, version: '' }
    },
    async update(_root: string, _entry: string, change: (text: string | undefined, version: string) => unknown) {
      const next = (await change(journal, '')) as string | undefined
      if (next === undefined) return { text: journal ?? '', version: '', written: false }
      journal = next
      return { text: next, version: '', written: true }
    }
  } as ReturnType<typeof memoryFiles>
}

describe('Viel Offenes zugleich', () => {
  /** Je Chat eine Nachricht; alle Gedanken laufen, dann enden alle zugleich. */
  async function round(bench: Bench, name: string, chats: number, text: string, question?: string) {
    const [turns, replies] = [bench.turns.length, bench.replies.length]
    for (let index = 0; index < chats; index++) bench.write(`${name}-${index}`, question, idOf('c', index))
    await settleUntil(() => bench.turns.length === turns + chats)
    expect(bench.turns).toHaveLength(turns + chats)
    for (const turn of bench.turns.slice(turns)) turn.finish(answer(text))
    await settleUntil(() => bench.replies.length === replies + chats)
  }

  it.each([
    { chats: 8, length: 15_000, rounds: 2 },
    { chats: 30, length: 8_000, rounds: 1 },
    { chats: 1, length: 150_000, rounds: 2 },
    { chats: 4, length: 40_000, rounds: 2 },
    { chats: 1, length: 90_000, rounds: 3 }
  ])('kostet andere Chats weder Session noch Kennung: $chats zu $length Zeichen', async (given) => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    await ask(bench, 'alt1', 'c-alt', 'Eins')
    const session = bench.turns[0]!.input.session.id
    bench.state.refuse = 'chat-archived'
    await ask(bench, 'nz', 'c-nz', 'Nicht zugestellt')
    bench.state.refuse = undefined
    for (let index = 0; index < given.rounds; index++)
      await round(bench, `r${index}`, given.chats, 'a'.repeat(given.length))
    const { length } = bench.turns

    await restarted(bench)
    expect(bench.runtime.ownSessions()).toContain(session)
    bench.write('alt2', undefined, 'c-alt')
    await settle()
    expect(bench.turns.slice(length).map(({ input }) => input.session)).toEqual([{ kind: 'resume', id: session }])
    expect(bench.replies.map(({ message }) => message)).not.toContain('nz')
  })

  it('stellt alle Antworten ganz zu, wenn sehr viele Gedanken zugleich enden, und kommt nach dem Neustart wieder', async () => {
    const [chats, text] = [30, 'a'.repeat(200_000)]
    const bench = agentBench({ files: lightFiles() })
    bench.state.hidesAnswered = true
    bench.runtime.environmentOpened(ROOT)
    await round(bench, 'm', chats, text)
    expect(bench.replies).toHaveLength(chats)
    expect(bench.replies.every((reply) => reply.text === text)).toBe(true)
    await settleUntil(() => size(bench) < 1024 * 1024)
    expect(size(bench)).toBeLessThan(1024 * 1024)

    await restarted(bench)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    await ask(bench, 'danach', idOf('c', 0), 'Da')
    expect(bench.turns).toHaveLength(chats + 1)
    expect(bench.replies.at(-1)).toMatchObject({ message: 'danach', text: 'Da' })
  }, 20_000)

  it('nimmt eine abgewiesene Nachricht auf, sobald Begonnenes erledigt ist, ohne Schleife', async () => {
    // Ein Steuerzeichen belegt in JSON sechs Bytes: So füllen wenige Nachrichten das Journal.
    const [chats, question] = [9, '\u0001'.repeat(190_000)]
    const bench = agentBench({ files: lightFiles() })
    bench.state.hidesAnswered = true
    bench.runtime.environmentOpened(ROOT)
    for (let index = 0; index < chats; index++) bench.write(idOf('m', index), question, idOf('c', index))
    await settleUntil(() => bench.turns.length > 6)
    // Auch die Weckrufe nach den abgewiesenen sind zu Ende.
    for (let round = 0; round < 10; round++) await settle()
    const first = bench.turns.length
    expect(first).toBeLessThan(chats)

    // Solange nichts endet, fragt niemand nach.
    const asked = bench.chats.open.mock.calls.length
    await settle()
    expect(bench.chats.open).toHaveBeenCalledTimes(asked)

    for (const turn of bench.turns.slice(0, first)) turn.finish(answer('Da'))
    await settleUntil(() => bench.turns.length === chats)
    expect(bench.turns).toHaveLength(chats)
    for (const turn of bench.turns.slice(first)) turn.finish(answer('Da'))
    await settleUntil(() => bench.replies.length === chats)
    expect(new Set(bench.replies.map(({ message }) => message)).size).toBe(chats)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    // Höchstens ein Weckruf je Zustellung.
    expect(bench.chats.open.mock.calls.length - asked).toBeLessThanOrEqual(chats)
  }, 20_000)
})

describe('Platz für das Ende von Begonnenem', () => {
  const tickOf = (input: Extract<JournalEntry, { kind: 'tick' }>['input'], effects: PlannedEffect[] = []) =>
    ({ kind: 'tick', at: 1, input, effects, steps: [] }) satisfies JournalEntry
  const asks = (index: number, text = 'Frage') =>
    ({
      ...{ type: 'message' as const, chat: idOf('c', index), message: idOf('m', index), text },
      ...{ environment: ROOT, brain: true }
    }) as const

  /** Ein Journal mit diesem Stand, so groß, dass es mit der nächsten Zeile neu beginnt. */
  function dueFor(world: World) {
    const line = `${JSON.stringify({ kind: 'world', at: 1, world })}\n`
    return memoryFiles({ [PATH]: line.repeat(Math.ceil((512 * 1024) / line.length)) })
  }

  /** Eine Nachricht so weit, wie sie im Weltbild am meisten belegt: gelesen, gedacht, die Antwort begonnen. */
  function atWorst(index: number, long: string, question?: string): JournalEntry[] {
    const input = asks(index, question)
    const { chat, message } = input
    const [view, thought, reply] = [`view:${message}`, `thought:${message}`, `answer:${message}`]
    const session = { id: idOf('a', index) as SessionId, environment: ROOT }
    return [
      tickOf(input, [{ kind: 'api-read', effectId: view, message, operation: 'view.show' }]),
      tickOf({ type: 'effect-ended', chat, effectId: view, value: long }, [
        { kind: 'start-thought', effectId: thought, message, view: long }
      ]),
      { kind: 'sent', at: 1, chat, effectId: thought, session },
      tickOf({ type: 'thought-ended', chat, effectId: thought, answer: long, session }, [
        { kind: 'write-reply', effectId: reply, message, template: 'answer', thought }
      ]),
      { kind: 'sent', at: 1, chat, effectId: reply, text: long }
    ]
  }

  it.each([
    { count: 30, long: 'a'.repeat(200_000), question: 'Frage' },
    { count: 60, long: 'a'.repeat(100_000), question: 'Frage' },
    { count: 100, long: 'a'.repeat(64_000), question: 'Frage' },
    { count: 40, long: '\u0001'.repeat(200_000), question: 'ä'.repeat(95_000) },
    { count: 600, long: '\u0001😀'.repeat(20_000), question: 'Frage' }
  ])('reicht für $count Gedanken zugleich, und keine Frage ist gekürzt (Fall %#)', async (given) => {
    const { count, long, question } = given
    const worlds = Array.from({ length: count }, (_, index) => atWorst(index, long, question))
    // Das Journal, als die letzte Nachricht noch angenommen wurde: Alle warten.
    const waiting = replay(worlds.slice(0, -1).map(([first]) => first!))
    const files = dueFor(waiting)
    const journal = await openAgentJournal(files, ROOT, 'assistant', 'j1')
    if ('reason' in journal) throw new Error(journal.reason)
    expect(await journal.append(worlds.at(-1)![0]!, waiting)).toBe('written')

    const world = replay(worlds.flat())
    const { chat, message } = asks(count - 1)
    const last = tickOf({ type: 'effect-ended', chat, effectId: `answer:${message}` })
    const filler = dueFor(waiting)
    const full = await openAgentJournal(filler, ROOT, 'assistant', 'j1')
    if ('reason' in full) throw new Error(full.reason)
    expect(await full.append(last, world)).toBe('written')
    const again = await openAgentJournal(filler, ROOT, 'assistant', 'j1')
    if ('reason' in again) throw new Error(again.reason)
    const read = Object.values(again.world.chats)
    expect(read).toHaveLength(count)
    expect(read.every(({ messages }) => messages[0]!.text === question)).toBe(true)
    expect(read.filter(({ messages }) => messages[0]!.state === 'answered')).toHaveLength(1)
  })

  it('nimmt nicht mehr kleine Nachrichten an, als es Enden aufnehmen kann', async () => {
    const world = replay(Array.from({ length: 1_000 }, (_, index) => tickOf(asks(index))))
    const files = dueFor(world)
    const journal = await openAgentJournal(files, ROOT, 'assistant', 'j1')
    if ('reason' in journal) throw new Error(journal.reason)
    expect(await journal.append(tickOf(asks(1_000)), world)).toBe('full')
  })
})
