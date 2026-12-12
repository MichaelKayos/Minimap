import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cacheSessionList, isSessionInside, type LocatedSession } from '@src/main/sessions/session-list'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import type { ActivityWatch } from '@src/main/sessions/activity'

const original: LocatedSession[] = [
  { sessionId: sid('session'), cwd: absolutePath('/project'), lastModified: 1, summary: 'Original' }
]
const renamed: LocatedSession[] = [{ ...original[0]!, lastModified: 2, summary: 'Umbenannt' }]

afterEach(() => vi.useRealTimers())

describe('Zugehörigkeit einer einzelnen Session', () => {
  const environment = {
    path: absolutePath(resolve('project')),
    roots: [resolve('linked')],
    removed: [resolve('removed')]
  }
  const id = sid('session')

  it('prüft nur die gesuchte ID und lässt ein fremdes Transkript nicht durch die Hintergrundliste ersetzen', () => {
    const activity = {
      inBackground: vi.fn<ActivityWatch['inBackground']>(() => [[id, { cwd: environment.path, runningSince: 1 }]])
    }
    const path = vi.fn(() => environment.path)
    const unrelated = {
      ...original[0]!,
      sessionId: sid('other'),
      get cwd() {
        return path()
      }
    }
    const outside = { ...original[0]!, cwd: absolutePath(resolve('elsewhere')) }
    expect(isSessionInside(environment, id, [unrelated, outside], activity)).toBe(false)
    expect(path).not.toHaveBeenCalled()
    expect(activity.inBackground).not.toHaveBeenCalled()
  })

  it('berücksichtigt auch mehrere Transkripte, verknüpfte und entfernte Worktrees', () => {
    const outside = { ...original[0]!, cwd: absolutePath(resolve('elsewhere')) }
    for (const cwd of ['project', 'linked', 'removed']) {
      const inside = { ...original[0]!, cwd: absolutePath(resolve(cwd, 'sub')) }
      expect(isSessionInside(environment, id, [outside, inside], { inBackground: () => [] })).toBe(true)
    }
  })

  it('prüft neue Hintergrundsessions ohne Transkript und blendet die Inbox aus beiden Quellen aus', () => {
    const hidden = { ...environment, inboxSessionIds: new Set([id]) }
    const activity: Pick<ActivityWatch, 'inBackground'> = {
      inBackground: () => [[id, { cwd: environment.path, runningSince: 1 }]]
    }
    expect(isSessionInside(environment, id, [], activity)).toBe(true)
    expect(isSessionInside(hidden, id, [], activity)).toBe(false)
    expect(isSessionInside(hidden, id, [{ ...original[0]!, cwd: environment.path }], activity)).toBe(false)
    expect(isSessionInside(environment, id, [], { inBackground: () => [[id, { cwd: environment.path }]] })).toBe(false)
  })
})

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
