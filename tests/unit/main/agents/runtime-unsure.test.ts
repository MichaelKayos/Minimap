/**
 * Wem die Adresse des Agenten gehört, ist während eines Commits nicht zu sagen (`.git/index.lock`). Das ist kein Profil
 * des Projekts: Die Laufzeit fragt von selbst bald erneut (AGENT-N2).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { agentBench, answer, ROOT } from './runtime-bench.testutil'

type Bench = ReturnType<typeof agentBench>
const settle = () => vi.advanceTimersByTimeAsync(0)
const MINUTE = 60_000
const work = async (bench: Bench) => (await bench.overview())?.work?.map(({ message, state }) => [message, state])

async function opened(): Promise<{ bench: Bench; window: { dispose(): void } }> {
  const bench = agentBench()
  bench.state.hidesAnswered = true
  const window = bench.runtime.environmentOpened(ROOT)
  await settle()
  return { bench, window }
}

describe('Adresse gerade nicht feststellbar', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('liest eine Nachricht nach, sobald es wieder geht, ohne eine neue', async () => {
    const { bench } = await opened()
    bench.state.unsure = true
    bench.write('m1')
    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    expect(bench.turns).toEqual([])
    bench.state.unsure = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(bench.turns).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stellt eine fertige Antwort nach, einmal, und nennt die Nachricht bis dahin wartend', async () => {
    const { bench } = await opened()
    bench.write('m1')
    await settle()
    bench.state.unsure = true
    expect(await work(bench)).toEqual([['m1', 'running']])
    bench.turns[0]!.finish(answer('Eins'))
    await settle()
    expect(bench.replies).toEqual([])
    expect(await work(bench)).toEqual([['m1', 'queued']])
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    bench.state.unsure = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(bench.replies.map(({ text }) => text)).toEqual(['Eins'])
    expect(await work(bench)).toBeUndefined()
    expect(bench.turns).toHaveLength(1)
  })

  it('zeigt einen laufenden Gedanken weiter und stoppt ihn', async () => {
    const { bench } = await opened()
    bench.write('m1')
    await settle()
    bench.state.unsure = true
    expect(await bench.overview()).toMatchObject({ status: 'thinking' })
    expect(bench.runtime.stop(ROOT, { agent: 'assistant', chat: 'c1', message: 'm1' })).toBe(true)
    await settle()
    expect(bench.turns[0]!.signal.aborted).toBe(true)
    expect(await bench.overview()).toMatchObject({ status: 'waiting' })
    expect(await work(bench)).toEqual([['m1', 'canceled']])
  })

  it('findet seine Chats, wenn die Umgebung genau dann öffnet', async () => {
    const bench = agentBench()
    bench.state.unsure = true
    bench.write('m1')
    bench.runtime.environmentOpened(ROOT)
    await settle()
    bench.state.unsure = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(bench.turns).toHaveLength(1)
  })

  it('fragt auch erneut, wenn erst die Chats nicht lesbar waren', async () => {
    const { bench } = await opened()
    bench.state.unreadable = true
    bench.write('m1')
    await settle()
    expect(bench.turns).toEqual([])
    bench.state.unreadable = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(bench.turns).toHaveLength(1)
  })

  it('hört nach einer Weile auf und beginnt mit der nächsten Nachricht wieder', async () => {
    const { bench } = await opened()
    bench.state.unsure = true
    bench.write('m1')
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE)
    expect(vi.getTimerCount()).toBe(0)
    expect(bench.chats.rootOf.mock.calls.length).toBeLessThan(100)
    bench.write('m2', 'Und?', 'c2')
    await settle()
    bench.state.unsure = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(bench.turns).toHaveLength(2)
  })

  it('fragt für ein Profil des Projekts nicht erneut', async () => {
    const { bench } = await opened()
    bench.state.profile = true
    bench.write('m1')
    await settle()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('lässt beim Schließen des Fensters und beim Beenden keinen Zeitgeber übrig', async () => {
    for (const ends of ['window', 'app'] as const) {
      const { bench, window } = await opened()
      bench.runtime.environmentOpened(absolutePath('/projects/demo-worktree')).dispose()
      bench.state.unsure = true
      bench.write('m1')
      await settle()
      expect(vi.getTimerCount()).toBe(1)
      if (ends === 'window') window.dispose()
      else bench.runtime.dispose()
      expect(vi.getTimerCount()).toBe(0)
      await vi.advanceTimersByTimeAsync(MINUTE)
      expect(bench.turns).toEqual([])
    }
  })

  it('lässt auch keinen übrig, wenn das Fenster schließt, bevor ein Agent gefunden war', async () => {
    for (const ends of ['window', 'app'] as const) {
      const bench = agentBench()
      bench.state.unsure = true
      const window = bench.runtime.environmentOpened(ROOT)
      await settle()
      expect(vi.getTimerCount()).toBe(1)
      if (ends === 'window') window.dispose()
      else bench.runtime.dispose()
      expect(vi.getTimerCount()).toBe(0)
    }
  })
})
