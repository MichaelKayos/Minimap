import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { environmentOfCwd, isSessionInside, sessionsOf, type LocatedSession } from '@src/main/sessions/session-list'
import { cacheSessionList } from '@src/main/sessions/session-inventory'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import type { ActivityWatch } from '@src/main/sessions/activity'

const original: LocatedSession[] = [
  { sessionId: sid('session'), cwd: absolutePath('/project'), lastModified: 1, summary: 'Original' }
]
const renamed: LocatedSession[] = [{ ...original[0]!, lastModified: 2, summary: 'Umbenannt' }]

afterEach(() => vi.useRealTimers())

it('holt nach dem Löschen einer Fortsetzung auch deren zuvor ausgeblendete Vorgänger zurück', async () => {
  const successor = { ...original[0]!, sessionId: sid('nachfolger') }
  const listSessions = vi.fn(async () => original).mockResolvedValueOnce([successor])
  const list = cacheSessionList({ listSessions, getSessionInfo: vi.fn() }, () => {})
  try {
    await expect(list.read()).resolves.toEqual([successor])
    list.changed({ kind: 'removed', sessionId: successor.sessionId })
    await expect(list.read()).resolves.toEqual(original)
    expect(listSessions).toHaveBeenCalledTimes(2)
  } finally {
    list.close()
  }
})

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
    const hidden = { ...environment, hiddenSessionIds: new Set([id]) }
    const activity: Pick<ActivityWatch, 'inBackground'> = {
      inBackground: () => [[id, { cwd: environment.path, runningSince: 1 }]]
    }
    expect(isSessionInside(environment, id, [], activity)).toBe(true)
    expect(isSessionInside(hidden, id, [], activity)).toBe(false)
    expect(isSessionInside(hidden, id, [{ ...original[0]!, cwd: environment.path }], activity)).toBe(false)
    expect(isSessionInside(environment, id, [], { inBackground: () => [[id, { cwd: environment.path }]] })).toBe(false)
  })
})

describe('Umgebung eines Arbeitsordners für session.* (session-ereignisse/01)', () => {
  const project = { path: absolutePath(resolve('project')), roots: [resolve('linked')], removed: [resolve('removed')] }
  const other = { path: absolutePath(resolve('other')), roots: [] }

  it('nach derselben Regel wie die Liste: Ordner, Worktree, entfernter Worktree', () => {
    for (const cwd of ['project', 'linked', 'removed']) {
      expect(environmentOfCwd(absolutePath(resolve(cwd, 'sub')), [other, project])).toBe(project.path)
    }
    expect(environmentOfCwd(absolutePath(resolve('other')), [other, project])).toBe(other.path)
  })

  it('verschachtelte Umgebungen: die tiefste, in der der Ordner liegt, gleich in welcher Reihenfolge', () => {
    const inner = { path: absolutePath(resolve('project', 'packages', 'app')), roots: [] }
    const cwd = absolutePath(resolve('project', 'packages', 'app', 'src'))
    expect(environmentOfCwd(cwd, [project, inner])).toBe(inner.path)
    expect(environmentOfCwd(cwd, [inner, project])).toBe(inner.path)
    expect(environmentOfCwd(absolutePath(resolve('project', 'packages')), [project, inner])).toBe(project.path)
    const holder = { path: absolutePath(resolve('holder')), roots: [resolve('project', 'packages', 'app', 'src')] }
    expect(environmentOfCwd(cwd, [inner, holder])).toBe(holder.path)
  })

  it('außerhalb jeder offenen Umgebung keine', () => {
    expect(environmentOfCwd(absolutePath(resolve('elsewhere')), [other, project])).toBeUndefined()
    expect(environmentOfCwd(absolutePath(resolve('project')), [])).toBeUndefined()
  })

  it('ausgeblendete Sessions zählen hier nicht: Die Regel fragt nur den Ordner', () => {
    const hidden = { ...project, hiddenSessionIds: new Set([sid('session')]) }
    expect(environmentOfCwd(absolutePath(resolve('project')), [hidden])).toBe(project.path)
  })
})

describe('Session-Liste für die Oberfläche', () => {
  it('teilt laufende Abfragen und verwendet das Ergebnis bis zum Ablauf weiter', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn(async () => original)
    const list = cacheSessionList({ listSessions: fetch, getSessionInfo: vi.fn() }, vi.fn())
    const started = list.read()

    expect(list.read()).toBe(started)
    await expect(started).resolves.toBe(original)
    vi.advanceTimersByTime(44_999)
    await list.read()
    expect(fetch).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await list.read()
    list.close()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('übernimmt während einer Abfrage gemeldete Änderungen erst danach und hält die Reihenfolge ein', async () => {
    const getSessionInfo = vi.fn(async () => renamed[0])
    const fetch = vi.fn(async (): Promise<LocatedSession[]> => []).mockResolvedValueOnce(original)
    const list = cacheSessionList({ listSessions: fetch, getSessionInfo }, vi.fn())
    const first = list.read()
    list.changed({ kind: 'metadata', sessionId: sid('session') })
    const update = list.read()
    await expect(first).resolves.toEqual(original)
    await expect(update).resolves.toEqual(renamed)
    list.changed({ kind: 'append', sessionId: sid('session') })
    const last = list.read()
    list.changed({ kind: 'removed', sessionId: sid('session') })
    list.changed({ kind: 'archive', sessionId: sid('session') })
    await expect(list.read()).resolves.toEqual([])
    await expect(last).resolves.toEqual(renamed)
    expect(getSessionInfo).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenCalledTimes(2)
    list.close()
  })

  it('behält eine vorübergehend unlesbare Session bis zum Abgleich und verlängert damit keine Zugangsfrist', async () => {
    vi.useFakeTimers()
    const listSessions = vi.fn(async (): Promise<LocatedSession[]> => []).mockResolvedValueOnce(original)
    const list = cacheSessionList({ listSessions, getSessionInfo: async () => undefined }, vi.fn())
    await list.read()
    vi.advanceTimersByTime(2_499)
    list.changed({ kind: 'append', sessionId: sid('session') })
    await expect(list.read()).resolves.toEqual(original)
    await expect(list.forAccess(2_500)).resolves.toEqual([])
    list.close()
    expect(listSessions).toHaveBeenCalledTimes(2)
  })

  it('liest nach einer Änderung an einer mehrdeutigen ID alle Transkripte neu', async () => {
    const listSessions = vi.fn(async () => renamed).mockResolvedValueOnce([...original, ...renamed])
    const getSessionInfo = vi.fn()
    const list = cacheSessionList({ listSessions, getSessionInfo }, vi.fn())
    await list.read()
    list.changed({ kind: 'removed', sessionId: sid('session') })
    await expect(list.read()).resolves.toEqual(renamed)
    list.close()
    expect(getSessionInfo).not.toHaveBeenCalled()
  })

  it('holt den vollständigen Stand, falls eine Einzelabfrage fehlgeschlagen ist', async () => {
    const listSessions = vi.fn(async () => renamed).mockResolvedValueOnce(original)
    const getSessionInfo = vi.fn().mockRejectedValue(new Error('SDK'))
    const list = cacheSessionList({ listSessions, getSessionInfo }, vi.fn())
    await list.read()
    list.changed({ kind: 'append', sessionId: sid('session') })
    await expect(list.read()).rejects.toThrow('SDK')
    await expect(list.read()).resolves.toEqual(renamed)
    list.close()
    expect(listSessions).toHaveBeenCalledTimes(2)
  })

  it('gleicht bei zwei gemeldeten Dateien auch dann vollständig ab, wenn das SDK nur eine nennt', async () => {
    const listSessions = vi.fn(async () => renamed).mockResolvedValueOnce(original)
    const getSessionInfo = vi.fn()
    const list = cacheSessionList({ listSessions, getSessionInfo }, vi.fn())
    await list.read()
    list.changed({ kind: 'ambiguous', sessionId: sid('session') })
    await expect(list.read()).resolves.toEqual(renamed)
    list.close()
    expect(getSessionInfo).not.toHaveBeenCalled()
  })

  it('ordnet eine fremde Antwort keiner Session zu und prüft vor dem Anhängen erneut', async () => {
    const listSessions = vi.fn(async (): Promise<LocatedSession[]> => []).mockResolvedValueOnce(original)
    const getSessionInfo = async () => ({ ...original[0]!, sessionId: sid('fremd') })
    const list = cacheSessionList({ listSessions, getSessionInfo }, vi.fn())
    await list.read()
    list.changed({ kind: 'metadata', sessionId: sid('session') })
    list.changed({ kind: 'metadata', sessionId: sid('neu') })
    await expect(list.read()).resolves.toEqual(original)
    await expect(list.forAccess(2500)).resolves.toEqual([])
    list.close()
  })

  it('startet nach einer Änderung eine neue Abfrage und teilt sie wieder', async () => {
    let loaded!: (sessions: LocatedSession[]) => void
    const oldRequest = new Promise<LocatedSession[]>((resolve) => (loaded = resolve))
    const fetch = vi.fn(async () => renamed).mockReturnValueOnce(oldRequest)
    const list = cacheSessionList({ listSessions: fetch, getSessionInfo: vi.fn() }, vi.fn())
    const first = list.read()
    const fresh = list.fresh()
    const following = list.read()
    expect(fetch).toHaveBeenCalledTimes(1)

    loaded(original)
    await expect(first).resolves.toBe(original)
    await expect(fresh).resolves.toBe(renamed)
    await expect(following).resolves.toBe(renamed)
    list.close()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('sessionsOf providerId-Fallback', () => {
  it('fällt ohne providerId auf claude zurück und behält explizite providerId bei', async () => {
    const cwd = absolutePath(resolve('project'))
    const env = { path: cwd, roots: [] }
    const all: LocatedSession[] = [
      { sessionId: sid('legacy'), cwd, lastModified: 10, summary: 'Alt' },
      { sessionId: sid('gem'), cwd, lastModified: 20, summary: 'Neu', providerId: 'gemini' }
    ]
    const transcripts = {
      neighboursOf: () => [],
      summaryOf: async () => ({}),
      clearedFrom: async () => undefined,
      modifiedAt: () => undefined,
      subagentsOf: async () => undefined
    } as never
    const desktop = { isArchived: () => false, close: () => {} }
    const activity = {
      inBackground: () => [],
      clearedFrom: () => undefined,
      activityOf: () => ({}),
      firstStartOf: () => undefined
    } as never

    const list = await sessionsOf(env, all, transcripts, desktop, activity)
    expect(list.find((s) => s.id === sid('legacy'))?.providerId).toBe('claude')
    expect(list.find((s) => s.id === sid('gem'))?.providerId).toBe('gemini')
  })
})
