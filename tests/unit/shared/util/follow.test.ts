import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { follow, poll } from '@src/shared/util/follow'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Ein Lesen, das der Test beendet. */
function controlledRead<T>() {
  const pending: ((value: T) => void)[] = []
  const read = vi.fn(() => new Promise<T>((done) => pending.push(done)))
  return { read, finish: (value: T) => pending.shift()?.(value), pending }
}

describe('follow', () => {
  it('sammelt Meldungen, liest einmal und meldet mit Zähler; gleich bleibt still', async () => {
    let value = 'a'
    const publish = vi.fn()
    const follower = follow({
      read: async () => value,
      same: (a, b) => a === b,
      publish,
      collectMs: 50,
      failed: vi.fn()
    })
    follower.touch()
    follower.touch()
    await vi.advanceTimersByTimeAsync(50)
    expect(publish).toHaveBeenCalledExactlyOnceWith('a', 1)

    follower.touch()
    await vi.advanceTimersByTimeAsync(50)
    expect(publish).toHaveBeenCalledTimes(1)

    value = 'b'
    follower.touch()
    await vi.advanceTimersByTimeAsync(50)
    expect(publish).toHaveBeenLastCalledWith('b', 2)
  })

  it('liest nie zweimal zugleich; was während des Lesens kam, liest es danach noch einmal', async () => {
    const { read, finish } = controlledRead<string>()
    const publish = vi.fn()
    const follower = follow({ read, same: (a, b) => a === b, publish, collectMs: 10, failed: vi.fn() })
    void follower.refresh()
    follower.touch()
    await vi.advanceTimersByTimeAsync(10)
    expect(read).toHaveBeenCalledTimes(1)

    finish('alt')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith('alt', 1)
    await vi.advanceTimersByTimeAsync(10)
    expect(read).toHaveBeenCalledTimes(2)
    finish('neu')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith('neu', 2)
  })

  it('hält einen überholten Stand zurück, höchstens holdMs lang', async () => {
    const { read, finish } = controlledRead<number>()
    const publish = vi.fn()
    const follower = follow({ read, same: (a, b) => a === b, publish, collectMs: 10, holdMs: 1_000, failed: vi.fn() })
    void follower.refresh()
    finish(1)
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenCalledTimes(1)

    // Während des Lesens kommt eine Meldung: Der Stand ist alt und geht nicht.
    void follower.refresh()
    follower.touch()
    finish(2)
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenCalledTimes(1)

    // Nach holdMs geht auch ein überholter Stand.
    await vi.advanceTimersByTimeAsync(1_000)
    follower.touch()
    finish(3)
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith(3, 2)
    // Die Meldung von eben liest es danach noch einmal.
    await vi.advanceTimersByTimeAsync(10)
    finish(4)
    await vi.advanceTimersByTimeAsync(0)
    expect(publish.mock.calls).toEqual([
      [1, 1],
      [3, 2],
      [4, 3]
    ])
  })

  it('nimmt eigene Zähler und meldet nach forget auch einen gleichen Stand; ein Lesen davor zählt nicht', async () => {
    const { read, finish } = controlledRead<string>()
    const publish = vi.fn()
    let counter = 40
    const follower = follow({
      read,
      same: (a, b) => a === b,
      publish,
      collectMs: 10,
      revision: () => ++counter,
      failed: vi.fn()
    })
    void follower.refresh()
    finish('x')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith('x', 41)

    void follower.refresh()
    follower.forget()
    finish('alt')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenCalledTimes(1)

    void follower.refresh()
    finish('x')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith('x', 42)
  })

  it('meldet einen Wurf, meldet nach close nichts mehr', async () => {
    const failed = vi.fn()
    const publish = vi.fn()
    const follower = follow({
      read: () => Promise.reject(new Error('kaputt')),
      same: () => false,
      publish,
      collectMs: 10,
      failed
    })
    await follower.refresh()
    expect(failed).toHaveBeenCalledWith(new Error('kaputt'))
    follower.close()
    follower.touch()
    await vi.advanceTimersByTimeAsync(100)
    expect(publish).not.toHaveBeenCalled()
  })
  it('now wartet ein laufendes Lesen ab, liest dann ohne Sammelzeit und endet mit dem Melden', async () => {
    const { read, finish } = controlledRead<string>()
    const publish = vi.fn()
    const follower = follow({ read, same: () => false, publish, collectMs: 250, failed: vi.fn() })
    void follower.refresh()
    // Gesammelte Meldungen und solche während des Lesens deckt das eine Lesen von now ab.
    follower.touch()
    let done = false
    const now = follower.now().then(() => (done = true))
    finish('alt')
    await vi.advanceTimersByTimeAsync(0)
    expect(publish).toHaveBeenLastCalledWith('alt', 1)
    expect(read).toHaveBeenCalledTimes(2)
    expect(done).toBe(false)

    finish('neu')
    await now
    expect(publish).toHaveBeenLastCalledWith('neu', 2)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(read).toHaveBeenCalledTimes(2)

    follower.close()
    await follower.now()
    expect(read).toHaveBeenCalledTimes(2)
  })
})

describe('poll', () => {
  it('liest nur, wenn der Blick anders ist, und sieht seltener nach, solange sich nichts ändert', async () => {
    let state = 'eins'
    const look = vi.fn(async () => state)
    const apply = vi.fn(async () => true)
    const poller = poll({ look, apply, ms: 100, failed: vi.fn() })
    await vi.advanceTimersByTimeAsync(0)
    expect(apply).toHaveBeenCalledTimes(1)

    // 5 s im Grundabstand, dann das Doppelte.
    await vi.advanceTimersByTimeAsync(5_000)
    expect(look).toHaveBeenCalledTimes(51)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(look).toHaveBeenCalledTimes(56)
    // Nach 30 s das Vierfache.
    await vi.advanceTimersByTimeAsync(24_000)
    look.mockClear()
    await vi.advanceTimersByTimeAsync(4_000)
    expect(look).toHaveBeenCalledTimes(10)
    expect(apply).toHaveBeenCalledTimes(1)

    // Eine Änderung: gelesen, und gleich wieder im Grundabstand.
    state = 'zwei'
    await vi.advanceTimersByTimeAsync(400)
    expect(apply).toHaveBeenLastCalledWith('zwei', expect.any(Function))
    look.mockClear()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(look).toHaveBeenCalledTimes(10)
    poller.close()
  })

  it('sagt, wenn ein Blick gleich blieb, nicht bei anderem und ohne Ergebnis', async () => {
    let state: string | undefined = 'eins'
    const unchanged = vi.fn()
    const poller = poll({ look: async () => state, apply: async () => true, unchanged, ms: 100, failed: vi.fn() })
    await vi.advanceTimersByTimeAsync(0)
    expect(unchanged).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(unchanged).toHaveBeenCalledTimes(1)
    state = undefined
    await vi.advanceTimersByTimeAsync(100)
    state = 'zwei'
    await vi.advanceTimersByTimeAsync(100)
    expect(unchanged).toHaveBeenCalledTimes(1)
    poller.close()
  })

  it('übergeht einen Blick ohne Ergebnis, versucht verworfenes Lesen erneut und sieht mit now sofort nach', async () => {
    // Beim ersten Mal schreibt die App gerade: kein Blick.
    const look = vi.fn(async () => (look.mock.calls.length === 1 ? undefined : 'a'))
    const apply = vi.fn(async () => apply.mock.calls.length > 1)
    const poller = poll({ look, apply, ms: 100, failed: vi.fn() })
    await vi.advanceTimersByTimeAsync(0)
    expect(apply).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(apply).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(100)
    expect(apply).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(100)
    expect(apply).toHaveBeenCalledTimes(2)

    const before = look.mock.calls.length
    poller.now()
    await vi.advanceTimersByTimeAsync(0)
    expect(look).toHaveBeenCalledTimes(before + 1)

    poller.close()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(look).toHaveBeenCalledTimes(before + 1)
  })

  it('meldet einen Wurf und sieht weiter nach; nach close liefert apply nicht mehr live', async () => {
    const failed = vi.fn()
    let calls = 0
    const look = vi.fn(async () => {
      calls++
      if (calls === 1) throw new Error('weg')
      return calls
    })
    let live: (() => boolean) | undefined
    const poller = poll({
      look,
      apply: async (_seen, isLive) => {
        live = isLive
        return true
      },
      ms: 100,
      failed
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(failed).toHaveBeenCalledWith(new Error('weg'))
    await vi.advanceTimersByTimeAsync(100)
    expect(live?.()).toBe(true)
    poller.close()
    expect(live?.()).toBe(false)
  })
})
