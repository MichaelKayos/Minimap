import { afterEach, describe, expect, it, vi } from 'vitest'
import { cacheSessionList, type LocatedSession } from '@src/main/sessions/session-list'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const original: LocatedSession[] = [
  { sessionId: sid('session'), cwd: absolutePath('/project'), lastModified: 1, summary: 'Original' }
]
const renamed: LocatedSession[] = [{ ...original[0]!, lastModified: 2, summary: 'Umbenannt' }]

afterEach(() => vi.useRealTimers())

describe('Session-Liste für die Oberfläche', () => {
  it('teilt laufende Abfragen und verwendet das Ergebnis bis zum Ablauf weiter', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn(async () => original)
    const list = cacheSessionList(2_500, fetch)
    const started = list.read()

    expect(list.read()).toBe(started)
    await expect(started).resolves.toBe(original)
    vi.advanceTimersByTime(2_499)
    await list.read()
    expect(fetch).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await list.read()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('erkennt nur laufende und gespeicherte Abfragen des aktuellen Stands', async () => {
    vi.useFakeTimers()
    const list = cacheSessionList(2_500, async () => original)
    vi.advanceTimersByTime(10)
    const start = performance.now()

    expect(list.beganSince(start)).toBe(false)
    const pending = list.read()
    expect(list.beganSince(start)).toBe(true)
    expect(list.beganSince(start + 1)).toBe(false)
    await pending
    expect(list.beganSince(start)).toBe(true)

    list.invalidate()
    expect(list.beganSince(start)).toBe(false)
  })

  it('startet nach einer Änderung eine neue Abfrage und teilt sie wieder', async () => {
    let loaded!: (sessions: LocatedSession[]) => void
    const oldRequest = new Promise<LocatedSession[]>((resolve) => (loaded = resolve))
    const fetch = vi.fn(async () => renamed).mockReturnValueOnce(oldRequest)
    const list = cacheSessionList(2_500, fetch)
    const first = list.read()
    const fresh = list.fresh()
    const following = list.read()
    expect(fetch).toHaveBeenCalledTimes(1)

    loaded(original)
    await expect(first).resolves.toBe(original)
    await expect(fresh).resolves.toBe(renamed)
    await expect(following).resolves.toBe(renamed)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
