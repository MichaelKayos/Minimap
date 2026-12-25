/** Die Laufzeit der Agenten: Aktivierung, Vorlagen, ein Gedanke je Chat, Journal und Neustart. */
import { describe, expect, it } from 'vitest'
import { revisionOf } from '@src/main/agents'
import { shippedAgent } from '@src/shared/agents/shipped'
import type { AgentDefinition } from '@src/shared/agents/model'
import { absolutePath } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { memoryFiles } from '@tests/fakes/memory-files'
import { agentBench, answer, ROOT, TOKEN } from './runtime-bench.testutil'

const words = messages().agentMessages.shipped
/** Alles, was gerade ansteht, zu Ende bringen: Hier gibt es keine Zeitgeber, nur Promises. */
const settle = async () => {
  for (let turn = 0; turn < 200; turn++) await Promise.resolve()
}

const cloned: AgentDefinition = {
  id: 'helper',
  name: 'Helfer',
  origin: 'project',
  profile: '# Helfer',
  tree: shippedAgent.tree
}

describe('Aktivierung (Z5)', () => {
  it('lässt einen Agenten aus einem geklonten Ordner nichts lesen, nichts antworten und nicht denken', async () => {
    const bench = agentBench({ agents: [cloned] })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.chats.open).not.toHaveBeenCalled()
    expect(bench.read).not.toHaveBeenCalled()
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    expect(bench.journal()).toEqual([])
    expect(await bench.overview()).toMatchObject({ id: 'helper', status: 'inactive' })
  })

  it('denkt nach der Aktivierung genau dieses Stands; ein geänderter Baum ruht wieder', async () => {
    const bench = agentBench({ agents: [cloned] })
    bench.state.activation = revisionOf(bench.files, cloned)
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.turns).toHaveLength(1)
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])

    bench.state.agents = [{ ...cloned, tree: { type: 'selector', children: [shippedAgent.tree] } }]
    expect(await bench.overview()).toMatchObject({ status: 'inactive' })
    bench.write('m2')
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.replies).toHaveLength(1)
  })

  it('merkt sich das Ende eines Gedankens, dessen Agent inzwischen ruht, und antwortet erst wieder aktiv', async () => {
    const bench = agentBench({ agents: [cloned] })
    const active = revisionOf(bench.files, cloned)
    bench.state.activation = active
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.state.activation = undefined
    bench.turns[0]!.finish(answer('Spät'))
    await settle()
    expect(bench.replies).toEqual([])
    bench.state.activation = active
    bench.write('m2')
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Spät'])
  })

  it('nennt einen Baum mit unbekanntem Knoten fehlerhaft und tut nichts', async () => {
    const bench = agentBench({ agents: [{ ...shippedAgent, tree: { type: 'shout' } }] })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(await bench.overview()).toMatchObject({ status: 'behavior-invalid' })
    expect(bench.replies).toEqual([])
  })
})

describe('Ohne Big-Brain', () => {
  it('antwortet mit der Ansicht und dem Angebot, ohne Modellaufruf', async () => {
    const bench = agentBench()
    bench.state.brain = false
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.read).toHaveBeenCalledExactlyOnceWith('assistant', ROOT, 'view.show')
    expect(bench.replies).toEqual([
      {
        agentId: 'assistant',
        chat: 'c1',
        message: 'm1',
        key: 'assistant/view-and-offer:m1',
        text: words.replies.viewAndOffer('Board')
      }
    ])
    expect(bench.turns).toEqual([])
    expect(await bench.overview()).toMatchObject({ status: 'waiting', brain: false, why: { at: 1_000 } })
  })

  it('bietet das Verbinden auch an, wenn sich keine Ansicht lesen lässt', async () => {
    const bench = agentBench()
    Object.assign(bench.state, { brain: false, view: undefined })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual([words.replies.offer])
  })
})

describe('Mit Big-Brain', () => {
  it('startet je Nachricht genau einen Gedanken in der Session des Chats, mit dem Token des Agenten', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.turns).toHaveLength(1)
    const [first] = bench.turns
    expect(first!.input).toMatchObject({
      cwd: ROOT,
      threadId: 'c1',
      agentId: 'assistant',
      session: { kind: 'new' },
      capabilityProfile: 'read-only',
      agentApi: { variables: { MINIMAP_AGENT_TOKEN: `${TOKEN}_assistant` } }
    })
    expect(first!.input.prompt).toContain('Frage m1')
    expect(first!.input.prompt).toContain('Board')
    expect(await bench.overview()).toMatchObject({ status: 'thinking' })
    expect(bench.runtime.running()).toBe(1)

    // Die zweite Nachricht wartet, auch wenn sie mehrfach gemeldet wird.
    bench.write('m2')
    bench.runtime.messageReceived(ROOT)
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.replies).toEqual([])

    first!.finish(answer('Eins'))
    await settle()
    expect(bench.ended).toEqual([first!.input.session.id])
    expect(bench.replies.map(({ message, text }) => [message, text])).toEqual([['m1', 'Eins']])
    expect(bench.turns).toHaveLength(2)
    expect(bench.turns[1]!.input.session).toEqual({ kind: 'resume', id: first!.input.session.id })
    bench.turns[1]!.finish(answer('Zwei'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins', 'Zwei'])
    expect([...bench.runtime.ownSessions()]).toEqual([first!.input.session.id])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
  })

  it('nennt einen gescheiterten Gedanken im Chat und im Status, ohne ihn zu wiederholen', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish({ kind: 'failure', reason: 'rate-limited' })
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual([words.replies.thoughtFailed(words.faults['rate-limited'])])
    expect(bench.turns).toHaveLength(1)
    expect(await bench.overview()).toMatchObject({ status: 'brain-failed', fault: 'rate-limited' })
  })

  it('beginnt einmal eine neue Session mit dem bisherigen Chat, wenn der Anbieter die alte nicht mehr kennt', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    bench.write('m2')
    await settle()
    bench.turns[1]!.finish({ kind: 'failure', reason: 'session-not-found' })
    await settle()
    expect(bench.turns).toHaveLength(3)
    const { session, prompt } = bench.turns[2]!.input
    expect(session.kind).toBe('new')
    expect(session.id).not.toBe(bench.turns[0]!.input.session.id)
    expect(prompt).toContain('Frage m1\n\nEins')
    bench.turns[2]!.finish({ kind: 'failure', reason: 'session-not-found' })
    await settle()
    expect(bench.turns).toHaveLength(3)
  })

  it('schreibt nie in eine Session, die ein anderer hält', async () => {
    const bench = agentBench()
    bench.state.busy = true
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.replies.map(({ text }) => text)).toEqual([words.replies.thoughtFailed(words.faults['session-busy'])])
  })

  it('lässt eine Nachricht unbeantwortet, deren Antwort der Chat ablehnt, und nennt den Grund', async () => {
    const bench = agentBench()
    bench.state.refuse = 'chat-archived'
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.chats.reply).toHaveBeenCalledTimes(1)
    expect(bench.turns).toHaveLength(1)
    expect(await bench.overview()).toMatchObject({ status: 'delivery-failed', fault: 'chat-archived' })
  })
})

describe('Stand je Nachricht und Stoppen (REL-4)', () => {
  const thought = (message: string) => ({ agent: 'assistant', chat: 'c1', message })
  const work = async (bench: ReturnType<typeof agentBench>) =>
    (await bench.overview())?.work?.map(({ message, state, fault }) => [message, state, ...(fault ? [fault] : [])])

  it('stoppt nur den laufenden Gedanken: Die Nachricht bleibt beantwortet im Chat, die wartende kommt an die Reihe', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    bench.write('m2')
    await settle()
    expect(await work(bench)).toEqual([
      ['m1', 'running'],
      ['m2', 'queued']
    ])
    expect(bench.runtime.stop(ROOT, thought('m2'))).toBe(false)
    expect(bench.runtime.stop(absolutePath('/projects/other'), thought('m1'))).toBe(false)
    expect(bench.turns[0]!.signal.aborted).toBe(false)

    expect(bench.runtime.stop(ROOT, thought('m1'))).toBe(true)
    await settle()
    expect(bench.turns[0]!.signal.aborted).toBe(true)
    expect(bench.replies.map(({ message, text }) => [message, text])).toEqual([
      ['m1', words.replies.thoughtFailed(words.faults.canceled)]
    ])
    expect(bench.turns).toHaveLength(2)
    expect(bench.turns[1]!.signal.aborted).toBe(false)
    expect(await work(bench)).toEqual([
      ['m2', 'running'],
      ['m1', 'canceled']
    ])
    expect(bench.runtime.stop(ROOT, thought('m1'))).toBe(false)
    bench.turns[1]!.finish(answer('Zwei'))
    await settle()
    expect(bench.replies.at(-1)).toMatchObject({ message: 'm2', text: 'Zwei' })
  })

  it('nennt ein Stoppen nicht Ausfall und wiederholt den Gedanken nach einem Neustart nicht', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.runtime.stop(ROOT, thought('m1'))
    await settle()
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    bench.runtime.dispose()
    bench.restart().environmentOpened(ROOT)
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(await work(bench)).toEqual([['m1', 'canceled']])
  })

  it('nennt je Nachricht den Grund, an dem der Gedanke oder die Zustellung scheiterte', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish({ kind: 'failure', reason: 'rate-limited' })
    await settle()
    bench.state.refuse = 'chat-archived'
    bench.write('m2')
    await settle()
    bench.turns[1]!.finish(answer('Zwei'))
    await settle()
    expect(await work(bench)).toEqual([
      ['m2', 'failed', 'chat-archived'],
      ['m1', 'failed', 'rate-limited']
    ])
  })
})

describe('Journal und Neustart', () => {
  it('legt den Ordner erst mit dem ersten Takt an, mit einer .gitignore, die den ganzen Ordner ausnimmt', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    await settle()
    expect([...bench.files.contents().keys()]).toEqual(['README.md'])
    bench.write('m1')
    await settle()
    expect(bench.journal().map(({ path }) => path)).toEqual(['.minimap/agents/assistant/journal/j1.jsonl'])
    const ignore = bench.files.contents().get('.minimap/agents/assistant/.gitignore')
    expect(new TextDecoder().decode(ignore)).toBe('*\n')
  })

  it('spielt nach einem beantworteten Gedanken nach, ohne Gedanken oder Antwort zu wiederholen', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    const before = await bench.overview()
    bench.runtime.dispose()
    bench.restart().environmentOpened(ROOT)
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.chats.reply).toHaveBeenCalledTimes(1)
    expect(await bench.overview()).toEqual(before)
    // Die Session des Chats überdauert den Neustart.
    bench.write('m2')
    await settle()
    expect(bench.turns[1]!.input.session).toEqual({ kind: 'resume', id: bench.turns[0]!.input.session.id })
  })

  it('wiederholt nach dem Abbruch eines begonnenen Gedankens keinen: Er gilt als unterbrochen', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.runtime.dispose()
    await settle()
    expect(bench.turns[0]!.signal.aborted).toBe(true)
    expect(bench.replies).toEqual([])
    bench.restart().environmentOpened(ROOT)
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.replies.map(({ text }) => text)).toEqual([words.replies.thoughtFailed(words.faults.interrupted)])
  })

  /** Der Absturz direkt nach der Zeile, die `cut` als Letzte behält. */
  async function crashedAfter(cut: (line: string) => boolean, bench: ReturnType<typeof agentBench>) {
    bench.runtime.dispose()
    const [journal] = bench.journal()
    const last = journal!.lines.findIndex(cut)
    expect(last).toBeGreaterThanOrEqual(0)
    const text = `${journal!.lines.slice(0, last + 1).join('\n')}\n`
    await bench.files.update(ROOT, journal!.path as never, () => text)
    bench.restart().environmentOpened(ROOT)
    await settle()
  }
  const plans = (kind: string) => (line: string) => line.includes('"kind":"tick"') && line.includes(`"kind":"${kind}"`)

  it('holt einen Gedanken nach, der beschlossen, aber noch nicht begonnen war', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    await crashedAfter(plans('start-thought'), bench)
    expect(bench.turns).toHaveLength(2)
    bench.turns[1]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })

  it.each([
    ['vor dem Versand', plans('write-reply')],
    ['nach dem Versand, vor der Quittung', (line: string) => line.includes('"kind":"sent"') && line.includes('"text"')]
  ])('legt eine Antwort nach einem Abbruch %s genau einmal an', async (_name, cut) => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    await crashedAfter(cut, bench)
    expect(bench.turns).toHaveLength(1)
    expect(bench.chats.reply).toHaveBeenCalledTimes(2)
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
  })

  it('liest ein mitgebrachtes Journal nicht: Es kann keinen Gedanken und keine Session unterschieben', async () => {
    const source = agentBench()
    source.runtime.environmentOpened(ROOT)
    source.write('m1')
    await settle()
    const [foreign] = source.journal()
    const bench = agentBench({
      files: memoryFiles({
        '.minimap/agents/assistant/journal/anderer.jsonl': foreign!.lines.slice(0, -1).join('\n') + '\n'
      })
    })
    bench.runtime.environmentOpened(ROOT)
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    expect([...bench.runtime.ownSessions()]).toEqual([])
  })

  it('ruht mit einem unlesbaren Journal und lässt die Datei, wie sie ist', async () => {
    const path = '.minimap/agents/assistant/journal/j1.jsonl'
    const bench = agentBench({ files: memoryFiles({ [path]: 'kaputt\n' }) })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(await bench.overview()).toMatchObject({ status: 'journal-unavailable' })
    expect(bench.turns).toEqual([])
    expect(new TextDecoder().decode(bench.files.contents().get(path))).toBe('kaputt\n')
  })
})

describe('Umgebungen', () => {
  it('hat ohne Inbox keine Agenten und liest nach dem Schließen keine Nachricht mehr', async () => {
    const bench = agentBench()
    bench.state.chats = false
    const opened = bench.runtime.environmentOpened(ROOT)
    await settle()
    expect(await bench.runtime.overview(ROOT)).toEqual([])
    bench.state.chats = true
    expect(await bench.runtime.overview(ROOT)).toHaveLength(1)
    opened.dispose()
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
  })

  it('führt für zwei Fenster derselben Umgebung einen Agenten', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.runtime.environmentOpened(ROOT).dispose()
    bench.write('m1')
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.changed).toHaveBeenCalled()
  })
})
