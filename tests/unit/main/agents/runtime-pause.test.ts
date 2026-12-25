/** Pausieren und Notstopp der Inbox gelten auch für den mitgelieferten Agenten (AGENT-3). */
import { describe, expect, it } from 'vitest'
import { messages } from '@src/shared/i18n/current'
import { agentBench, answer, ROOT } from './runtime-bench.testutil'

type Bench = ReturnType<typeof agentBench>

/** Alles, was gerade ansteht, zu Ende bringen: Hier gibt es keine Zeitgeber, nur Promises. */
const settle = async () => {
  for (let turn = 0; turn < 200; turn++) await Promise.resolve()
}
const { replies: texts, faults } = messages().agentMessages.shipped
const stopped = texts.thoughtFailed(faults.canceled)
const asked = (bench: Bench) => bench.turns.map(({ input }) => input.threadId)
const work = async (bench: Bench) => (await bench.overview())?.work?.map(({ message, state }) => [message, state])

async function opened(): Promise<Bench> {
  const bench = agentBench()
  bench.state.hidesAnswered = true
  bench.runtime.environmentOpened(ROOT)
  await settle()
  return bench
}

describe('Pausierte Inbox', () => {
  it('beginnt keinen Gedanken und holt ihn nach dem Fortsetzen von selbst genau einmal nach', async () => {
    const bench = await opened()
    bench.pause(true)
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.read).not.toHaveBeenCalled()
    expect(bench.replies).toEqual([])
    bench.pause(false)
    bench.pause(false)
    await settle()
    expect(bench.turns).toHaveLength(1)
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    bench.pause(true)
    bench.pause(false)
    await settle()
    expect(bench.turns).toHaveLength(1)
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })

  it('antwortet auch ohne Modell nicht, solange sie pausiert ist', async () => {
    const bench = await opened()
    bench.state.brain = false
    bench.pause(true)
    bench.write('m1')
    await settle()
    expect(bench.replies).toEqual([])
    bench.pause(false)
    await settle()
    expect(bench.replies).toHaveLength(1)
  })

  it('lässt einen laufenden Gedanken zu Ende gehen und stellt seine Antwort zu; der nächste wartet', async () => {
    const bench = await opened()
    bench.write('m1')
    bench.write('m2')
    await settle()
    bench.pause(true)
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
    expect(bench.turns).toHaveLength(1)
    expect(await work(bench)).toEqual([['m2', 'queued']])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    bench.pause(false)
    await settle()
    expect(bench.turns).toHaveLength(2)
    expect(await work(bench)).toEqual([['m2', 'running']])
  })

  it('hält mit der Pause eines Chats nur diesen an', async () => {
    const bench = await opened()
    bench.pause(['c1'])
    bench.write('m1', 'Hier?', 'c1')
    bench.write('m2', 'Und hier?', 'c2')
    await settle()
    expect(asked(bench)).toEqual(['c2'])
    bench.pause([])
    await settle()
    expect(asked(bench)).toEqual(['c2', 'c1'])
  })

  it('bleibt nach einem Neustart pausiert, auch für schon Beschlossenes, und läuft nach dem Fortsetzen einmal', async () => {
    const bench = await opened()
    // Die Pause kommt, während der Agent die Ansicht liest: Der Gedanke ist dann beschlossen und nicht begonnen.
    bench.read.mockImplementationOnce(async () => {
      bench.pause(true)
      return { text: 'Board' }
    })
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.runtime.running()).toBe(0)
    bench.runtime.dispose()
    bench.restart().environmentOpened(ROOT)
    bench.write('m2', 'Und?', 'c2')
    await settle()
    expect(bench.turns).toEqual([])
    bench.pause(false)
    await settle()
    expect(asked(bench).sort()).toEqual(['c1', 'c2'])
  })

  it('verpasst das Fortsetzen nicht, während er noch nach der Pause fragt', async () => {
    const bench = await opened()
    bench.write('m1')
    await settle()
    bench.write('m2')
    await settle()
    bench.pause(true)
    let late = (): void => undefined
    bench.chats.paused.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (late = resolve))
      return () => true
    })
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    bench.pause(false)
    await settle()
    late()
    await settle()
    expect(bench.turns).toHaveLength(2)
  })
})

describe('Pause, während der Beginn eines Gedankens ins Journal geht', () => {
  /** Ruft `then`, sobald der nächste Beginn geschrieben ist, bevor die Laufzeit davon weiß. */
  function onBegun(bench: Bench, then: () => void): void {
    const { update } = bench.files
    Object.assign(bench.files, {
      async update(...given: unknown[]): Promise<unknown> {
        const result: unknown = await Reflect.apply(update, bench.files, given)
        if (bench.journal()[0]?.lines.at(-1)?.includes('"kind":"sent"')) {
          Object.assign(bench.files, { update })
          then()
        }
        return result
      }
    })
  }

  it('startet ihn nicht und lässt ihn nach dem Fortsetzen genau einmal laufen', async () => {
    const bench = await opened()
    onBegun(bench, () => bench.pause(true))
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    expect(bench.runtime.running()).toBe(0)
    expect(await work(bench)).toEqual([['m1', 'queued']])
    bench.pause(false)
    bench.pause(false)
    await settle()
    expect(bench.turns.map(({ input }) => input.session.kind)).toEqual(['new'])
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })

  it('beantwortet ihn nach einem Neustart nicht als abgebrochen, sondern holt ihn nach dem Fortsetzen nach', async () => {
    const bench = await opened()
    onBegun(bench, () => bench.pause(true))
    bench.write('m1')
    await settle()
    bench.runtime.dispose()
    bench.restart().environmentOpened(ROOT)
    await settle()
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    expect(await work(bench)).toEqual([['m1', 'queued']])
    bench.pause(false)
    await settle()
    expect(bench.turns).toHaveLength(1)
    // Die Session des zurückgenommenen Beginns gab es nie: Dann beginnt er in einer neuen, wie sonst auch.
    bench.turns[0]!.finish({ kind: 'failure', reason: 'session-not-found' })
    await settle()
    bench.turns[1]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })

  it('verpasst ein Fortsetzen nicht, das gleich danach kommt', async () => {
    const bench = await opened()
    onBegun(bench, () => {
      bench.pause(true)
      onBegun(bench, () => bench.pause(false))
    })
    bench.write('m1')
    await settle()
    expect(bench.turns).toHaveLength(1)
  })

  it('gilt beim Notstopp und beim Stoppen weiter als abgebrochen', async () => {
    for (const how of ['emergency', 'stop'] as const) {
      const bench = await opened()
      onBegun(bench, () => {
        if (how === 'emergency') return bench.emergency()
        bench.pause(true)
        expect(bench.runtime.stop(ROOT, { agent: 'assistant', chat: 'c1', message: 'm1' })).toBe(true)
      })
      bench.write('m1')
      await settle()
      expect(bench.turns).toEqual([])
      expect(bench.replies.map(({ text }) => text)).toEqual([stopped])
    }
  })
})

describe('Notstopp der Inbox', () => {
  it('beendet jeden laufenden Gedanken, nennt es im Chat und beginnt den wartenden erst nach dem Fortsetzen', async () => {
    const bench = await opened()
    bench.write('m1', 'Eins?', 'c1')
    bench.write('m2', 'Zwei?', 'c2')
    bench.write('m3', 'Drei?', 'c1')
    await settle()
    expect(bench.turns).toHaveLength(2)
    bench.emergency()
    expect(bench.turns.map(({ signal }) => signal.aborted)).toEqual([true, true])
    await settle()
    expect(bench.replies.map(({ message, text }) => [message, text]).sort()).toEqual([
      ['m1', stopped],
      ['m2', stopped]
    ])
    expect(bench.runtime.running()).toBe(0)
    expect(bench.turns).toHaveLength(2)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    bench.pause(false)
    await settle()
    // Gestopptes läuft nicht von selbst noch einmal, wie ein gestoppter Turn der Inbox.
    expect(bench.turns.slice(2).map(({ input }) => input.prompt)).toEqual([expect.stringContaining('Drei?')])
  })

  it('beendet auch einen Gedanken, der schon vor dem Notstopp in einer pausierten Inbox lief', async () => {
    const bench = await opened()
    bench.write('m1')
    await settle()
    bench.pause(true)
    await settle()
    expect(bench.turns[0]!.signal.aborted).toBe(false)
    bench.emergency()
    expect(bench.turns[0]!.signal.aborted).toBe(true)
  })

  it('beginnt einen beschlossenen Gedanken nicht, wenn der Notstopp vor seinem Start kommt, und behält ihn', async () => {
    const bench = await opened()
    let asks = 0
    bench.read.mockImplementationOnce(async () => {
      // Die nächste Frage nach der Pause ist die vor dem Start des Gedankens; ihre Antwort ist dann schon überholt.
      asks = bench.chats.paused.mock.calls.length
      bench.chats.paused.mockImplementationOnce(async () => {
        bench.emergency()
        return () => false
      })
      return { text: 'Board' }
    })
    bench.write('m1')
    await settle()
    expect(bench.chats.paused.mock.calls.length).toBeGreaterThan(asks)
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    expect(await work(bench)).toEqual([['m1', 'queued']])
    bench.pause(false)
    await settle()
    expect(bench.turns).toHaveLength(1)
  })

  it('beginnt keine neue Session mehr, wenn der Anbieter die alte beim Notstopp nicht kannte', async () => {
    const bench = await opened()
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    bench.write('m2')
    await settle()
    expect(bench.turns[1]!.input.session.kind).toBe('resume')
    bench.turns[1]!.finish({ kind: 'failure', reason: 'session-not-found' })
    bench.emergency()
    await settle()
    expect(bench.turns).toHaveLength(2)
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins', stopped])
  })

  it('stellt eine fertige Antwort noch zu', async () => {
    const bench = await opened()
    bench.write('m1')
    await settle()
    bench.turns[0]!.finish(answer('Eins'))
    bench.emergency()
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })
})

describe('Meldungen der Inbox', () => {
  it('hört der Agent je Inbox einmal, auch nach vielen Nachrichten, und nach dem Beenden nicht mehr', async () => {
    const bench = await opened()
    bench.write('m1')
    await settle()
    expect(bench.followers.size).toBe(1)
    bench.runtime.dispose()
    expect(bench.followers.size).toBe(0)
  })
})
