/** Das Abo der Zustellung aus dem Ordner eines Fensters, das eine Sperre von selbst übersteht (AGENT-35). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDeliveryFollows } from '@src/main/agent-inbox/delivery-follow'
import type { InboxRoot } from '@src/main/agent-inbox/inbox-root'
import type { InboxResult } from '@src/main/ports/inbox-host'
import { absolutePath } from '@src/shared/brands'

const context = absolutePath('/projekt/worktree')
const root = absolutePath('/projekt')
const found = { value: { id: 'inbox-a', context, root, checkout: null } }

/** Reproduzierbare Zufallszahlen in [0, 1). */
function random(seed: number) {
  let state = seed
  return () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647
}

describe('Abo der Zustellung', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  function setup() {
    let answer: InboxResult<InboxRoot> | Error = { reason: 'unavailable' }
    let stops = 0
    const holding = vi.fn(async () => {
      if (answer instanceof Error) throw answer
      return answer
    })
    const parts = { stops: () => stops, stopped: vi.fn(), changed: vi.fn(), log: { error: vi.fn() } }
    const follows = createDeliveryFollows(parts)
    const ended = vi.fn()
    const start = vi.fn(() => ({ dispose: ended }))
    return {
      ...parts,
      ...follows,
      holding,
      start,
      ended,
      open: () => follows.follow({ holding }, context, start),
      answers: (next: typeof answer) => void (answer = next),
      emergency: () => void stops++
    }
  }

  it('fragt in wachsenden Abständen bis höchstens 30 s, auch nach Stunden noch, und beginnt dann einmal', async () => {
    const { open, answers, start, holding, ended } = setup()
    const watch = open()
    await vi.advanceTimersByTimeAsync(3 * 3_600_000)
    expect(holding.mock.calls.length).toBeLessThan(370)
    expect(start).not.toHaveBeenCalled()
    answers(found)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(start).toHaveBeenCalledExactlyOnceWith(found.value)
    expect(vi.getTimerCount()).toBe(0)
    watch.dispose()
    expect(ended).toHaveBeenCalledOnce()
  })

  it('fragt bei einem Ordner ohne Stamm nicht erneut', async () => {
    const { open, answers, holding } = setup()
    answers({ reason: 'conflict' })
    open()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(holding).toHaveBeenCalledOnce()
  })

  it('schreibt einen bleibenden Fehler einmal ins Protokoll und fragt weiter', async () => {
    const { open, answers, start, log } = setup()
    answers(new Error('Lesen'))
    open()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(log.error).toHaveBeenCalledOnce()
    answers(found)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(start).toHaveBeenCalledOnce()
  })

  it('fragt sofort, wenn der Stamm feststeht, und sagt erst nach einer Absage, dass er wartet', async () => {
    const { open, answers, arrived, waits, changed, start } = setup()
    open()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(waits(root)).toBe(false)
    arrived(context, root)
    expect(waits(root)).toBe(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(waits(root)).toBe(true)
    expect(changed).toHaveBeenCalledWith(root)
    answers(found)
    arrived(context, root)
    await vi.advanceTimersByTimeAsync(0)
    expect(start).toHaveBeenCalledOnce()
    expect(waits(root)).toBe(false)
  })

  it('beginnt nach einem Notstopp während des Wartens gestoppt', async () => {
    const { open, answers, emergency, stopped, start } = setup()
    stopped.mockImplementation(() => expect(start).not.toHaveBeenCalled())
    open()
    await vi.advanceTimersByTimeAsync(500)
    emergency()
    answers(found)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(stopped).toHaveBeenCalledExactlyOnceWith(root)
    expect(start).toHaveBeenCalledOnce()
  })

  /** Eine zufällige Folge aus Sperren, Funden und Zeit; danach ist die Sperre weg. */
  async function sequence(seed: number, end: 'watch' | 'delivery' | undefined) {
    const next = random(seed)
    const { open, answers, arrived, start, dispose } = setup()
    const watch = open()
    const steps = [
      () => answers({ reason: 'unavailable' }),
      () => answers({ reason: 'busy' }),
      () => answers(found),
      () => arrived(context, root),
      () => vi.advanceTimersByTimeAsync(next() * 40_000),
      () => vi.advanceTimersByTimeAsync(next() * 2_000)
    ]
    const play = async () => {
      for (let step = 0; step < 8; step++) await steps[Math.floor(next() * steps.length)]!()
    }
    await play()
    const before = start.mock.calls.length
    if (end === 'watch') watch.dispose()
    if (end === 'delivery') dispose()
    await play()
    answers(found)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(vi.getTimerCount(), `Folge ${seed}`).toBe(0)
    return [before, start.mock.calls.length]
  }

  it('beginnt in zufälligen Folgen genau einmal und lässt keinen Zeitgeber übrig', async () => {
    for (let seed = 1; seed <= 300; seed++) expect((await sequence(seed, undefined))[1], `Folge ${seed}`).toBe(1)
  })

  it.each(['watch', 'delivery'] as const)('beginnt in zufälligen Folgen nach dem Ende nie (%s)', async (end) => {
    for (let seed = 1; seed <= 300; seed++) {
      const [before, after] = await sequence(seed, end)
      expect(after, `Folge ${seed}`).toBe(before)
    }
  })
})
