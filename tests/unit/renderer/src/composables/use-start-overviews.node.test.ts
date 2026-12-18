import { describe, expect, it, vi } from 'vitest'
import { useStartOverviews } from '@src/renderer/src/composables/use-start-overviews'
import type { SessionOverviews } from '@src/shared/session'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const numbers = (count: number) => ({ '/a': { count } }) as unknown as SessionOverviews

describe('useStartOverviews: die Zahlen der Startseite (infrastructure/24)', () => {
  it('übernimmt geladene Zahlen und meldet ein Scheitern, die alten Zahlen bleiben', async () => {
    const fetch = vi.fn(async () => numbers(1))
    const overviews = useStartOverviews(fetch)
    await overviews.load()
    expect(overviews.overviews.value).toEqual(numbers(1))
    fetch.mockRejectedValueOnce(new Error('weg'))
    await overviews.load()
    expect(overviews.unavailable.value).toBe(true)
    expect(overviews.overviews.value).toEqual(numbers(1))
    await overviews.load()
    expect(overviews.unavailable.value).toBe(false)
  })

  it('lässt eine Meldung gelten, die nach der Anfrage kam', async () => {
    const answer = deferred<SessionOverviews>()
    const overviews = useStartOverviews(() => answer.promise)
    const loading = overviews.load()
    overviews.receive(numbers(2))
    answer.resolve(numbers(1))
    await loading
    expect(overviews.overviews.value).toEqual(numbers(2))
  })

  it('ein spätes Scheitern einer älteren Anfrage ändert nichts', async () => {
    const old = deferred<SessionOverviews>()
    const fetch = vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce(numbers(3))
    const overviews = useStartOverviews(fetch)
    const first = overviews.load()
    await overviews.load()
    old.reject(new Error('weg'))
    await first
    expect(overviews.unavailable.value).toBe(false)
    expect(overviews.overviews.value).toEqual(numbers(3))
  })
})
