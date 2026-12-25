/** Der mitgelieferte Agent ruht, solange das Projekt unter seiner Adresse ein eigenes Profil hat (AGENT-2). */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { agentBench, answer, ROOT } from './runtime-bench.testutil'

/** Alles, was gerade ansteht, zu Ende bringen: Hier gibt es keine Zeitgeber, nur Promises. */
const settle = async () => {
  for (let turn = 0; turn < 200; turn++) await Promise.resolve()
}

describe('Ein eigenes Profil des Projekts mit seiner Kennung', () => {
  it('lässt ihn ohne Neustart ruhen, sobald es entsteht, und arbeiten, sobald es wieder fehlt', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    await settle()
    bench.state.profile = true
    bench.write('m1')
    await settle()
    expect(bench.chats.open).toHaveBeenCalledTimes(1)
    expect(bench.turns).toEqual([])
    expect(bench.replies).toEqual([])
    bench.state.profile = false
    bench.write('m2', 'Und jetzt?', 'c2')
    await settle()
    expect(bench.turns.map(({ input }) => input.threadId).sort()).toEqual(['c1', 'c2'])
  })

  it('beginnt keinen Gedanken mehr, wenn es während des Lesens der Ansicht entsteht, und holt ihn später nach', async () => {
    const bench = agentBench()
    bench.read.mockImplementationOnce(async () => {
      bench.state.profile = true
      return { text: 'Board' }
    })
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    // Nicht begonnen heißt nicht laufend: Das Beenden fragt nicht nach ihm.
    expect(bench.runtime.running()).toBe(0)
    bench.state.profile = false
    bench.runtime.messageReceived(ROOT)
    await settle()
    expect(bench.turns).toHaveLength(1)
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
  })

  it('hält die Antwort eines laufenden Gedankens zurück und stellt sie erst ohne Profil zu, auch nach einem Neustart', async () => {
    for (const restarts of [false, true]) {
      const bench = agentBench()
      const opened = bench.runtime.environmentOpened(ROOT)
      bench.write('m1')
      await settle()
      bench.state.profile = true
      bench.turns[0]!.finish(answer('Eins'))
      await settle()
      expect(bench.chats.reply).not.toHaveBeenCalled()
      if (restarts) {
        opened.dispose()
        bench.runtime.dispose()
        bench.restart().environmentOpened(ROOT)
        await settle()
        expect(bench.chats.reply).not.toHaveBeenCalled()
      }
      bench.state.profile = false
      bench.runtime.messageReceived(ROOT)
      await settle()
      expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
      expect(bench.turns).toHaveLength(1)
    }
  })

  it('schreibt keine zweite Antwort, wenn das Profil inzwischen geantwortet hat', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    bench.state.profile = true
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    bench.replies.push({ agentId: 'assistant', chat: 'c1', message: 'm1', key: 'profil', text: 'Vom Profil' })
    bench.state.profile = false
    bench.runtime.messageReceived(ROOT)
    await settle()
    expect(bench.replies.map(({ text }) => text)).toEqual(['Vom Profil'])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
  })

  it('schreibt auch nach einem Absturz im Versand keine zweite neben die des Profils (AGENT-N4)', async () => {
    const bench = agentBench()
    bench.runtime.environmentOpened(ROOT)
    bench.write('m1')
    await settle()
    // Der Versand hat begonnen und kommt nie an.
    bench.chats.reply.mockImplementationOnce(() => new Promise(() => undefined))
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.chats.reply).toHaveBeenCalledTimes(1)
    bench.runtime.dispose()
    bench.replies.push({ agentId: 'assistant', chat: 'c1', message: 'm1', key: 'profil', text: 'Vom Profil' })
    bench.restart().environmentOpened(ROOT)
    await settle()
    expect(bench.chats.reply).toHaveBeenCalledTimes(2)
    expect(bench.replies.map(({ text }) => text)).toEqual(['Vom Profil'])
    expect(bench.turns).toHaveLength(1)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
  })

  it('findet die offenen Umgebungen wieder, wenn die erste inzwischen geschlossen ist', async () => {
    const bench = agentBench()
    const other = absolutePath('/projects/demo-worktree')
    const first = bench.runtime.environmentOpened(ROOT)
    await settle()
    bench.state.profile = true
    bench.runtime.environmentOpened(other)
    await settle()
    first.dispose()
    bench.state.profile = false
    bench.write('m1')
    await settle()
    expect(bench.turns.map(({ input }) => input.cwd)).toEqual([other])
  })
})
