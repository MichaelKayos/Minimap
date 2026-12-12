/**
 * Der Abbau der Sessions-Daten (technik/148): Nach `dispose()` ist kein Zeitgeber
 * aus `sessions/` mehr offen, und die Wächter über Transkripte und Archiv sind zu.
 */
import { absolutePath } from '@src/shared/brands'
import { afterEach, expect, it, vi } from 'vitest'
import type { Page } from '@src/main/ports/page'
import type { SessionList } from '@src/shared/session'
import { sessions as contract } from '@src/shared/contract/sessions'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { sid } from '@tests/fakes/session-id'
import { resolve } from 'node:path'

afterEach(() => {
  vi.useRealTimers()
})

it('nach dispose läuft kein Zeitgeber der Sessions mehr: Abfrage, Melden und Abgleich', async () => {
  vi.useFakeTimers()
  const { sessions, transcripts, archive, listAgents, changed } = sessionsWithFakes()
  // Startet die Abfrage des Status und die Wächter.
  await sessions.continuationOf(sid('s1'))
  await sessions.sessionOverviews()
  changed({ kind: 'append', sessionId: sid('s1') })
  await vi.advanceTimersByTimeAsync(0)
  // Abfrage, Melden und Abgleich: drei Zeitgeber.
  expect(vi.getTimerCount()).toBe(3)

  sessions.dispose()
  sessions.schedulePush()
  changed({ kind: 'append', sessionId: sid('s1') })
  await vi.advanceTimersByTimeAsync(0)

  expect(vi.getTimerCount()).toBe(0)
  expect(transcripts.close).toHaveBeenCalledOnce()
  expect(archive.close).toHaveBeenCalledOnce()
  const queried = listAgents.mock.calls.length
  await vi.advanceTimersByTimeAsync(10_000)
  expect(listAgents).toHaveBeenCalledTimes(queried)
})

it('eine Abfrage, die erst nach dem Abbau verlangt wird, fragt nicht laufend ab', async () => {
  vi.useFakeTimers()
  const { sessions, listAgents } = sessionsWithFakes()

  sessions.dispose()
  sessions.forgetLocation(sid('s1'))
  await vi.advanceTimersByTimeAsync(10_000)

  expect(vi.getTimerCount()).toBe(0)
  expect(listAgents.mock.calls.length).toBeLessThanOrEqual(1)
})

it('gibt aufeinanderfolgenden Ständen steigende revision, Ereignissen wie Antworten (technik/149)', async () => {
  vi.useFakeTimers()
  const sent: SessionList[] = []
  const page = {
    id: 1,
    send: (channel: string, value: SessionList) => {
      if (channel === contract.changed.channel) sent.push(value)
    },
    isDestroyed: () => false
  } as unknown as Page
  const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
  const { sessions } = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage])

  await sessions.pushNow()
  const answered = await sessions.environmentList(absolutePath(environment.path))
  await sessions.pushNow()
  sessions.dispose()

  const revisions = [sent[0]?.revision, answered.revision, sent[1]?.revision]
  expect(revisions).toEqual([1, 2, 3])
  expect(sent[1]?.sessions).toEqual([])
})

it('meldet einen neuen Stand, wenn ein Terminal auf- oder zugeht, und hört nach dem Abbau nicht mehr zu', async () => {
  vi.useFakeTimers()
  const sent: SessionList[] = []
  const page = {
    id: 1,
    send: (channel: string, value: SessionList) => {
      if (channel === contract.changed.channel) sent.push(value)
    },
    isDestroyed: () => false
  } as unknown as Page
  const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
  const { sessions, attachments } = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage])
  expect(attachments.size).toBe(1)

  for (const listener of attachments) listener(sid('s1'))
  await vi.advanceTimersByTimeAsync(1_000)
  expect(sent).toHaveLength(1)

  sessions.dispose()
  expect(attachments.size).toBe(0)
})

it('eine Session in einem aufgeräumten Worktree: Ihr Verlauf bleibt lesbar, Fortsetzen erkennt den Ort', async () => {
  const environment = absolutePath(resolve('/demo'))
  const removed = resolve('/demo.worktrees/board-12')
  const cwd = absolutePath(resolve('/demo.worktrees/board-12/src'))
  const listed = [{ sessionId: sid('wt'), cwd, summary: 'Im Worktree', lastModified: 1 }]
  const { sessions } = sessionsWithFakes(undefined, async () => listed, { removed: [removed] })
  try {
    expect(await sessions.cwdInEnvironment(environment, sid('wt'))).toBe(cwd)
    expect(sessions.inRemovedWorktree(environment, cwd)).toBe(true)
    expect(sessions.inRemovedWorktree(environment, resolve('/demo/src'))).toBe(false)
  } finally {
    sessions.dispose()
  }
})

it('eine Session in einem Worktree neben dem Ordner gehört zur Umgebung: Anhängen und Fortsetzen finden sie', async () => {
  // Pfade des Systems: Die Zuordnung folgt den Regeln von `pathPlatform`.
  const environment = absolutePath(resolve('/demo'))
  const worktree = resolve('/demo.worktrees/board-12')
  const cwd = absolutePath(resolve('/demo.worktrees/board-12/src'))
  const listed = [{ sessionId: sid('wt'), cwd, summary: 'Im Worktree', lastModified: 1 }]
  const inWorktree = sessionsWithFakes(undefined, async () => listed, { roots: [worktree] })
  const withoutGit = sessionsWithFakes(undefined, async () => listed)
  try {
    expect(await inWorktree.sessions.cwdInEnvironment(environment, sid('wt'))).toBe(cwd)
    expect(await inWorktree.sessions.sessionInEnvironment(environment, sid('wt'))).toBe(true)
    expect(await withoutGit.sessions.cwdInEnvironment(environment, sid('wt'))).toBeUndefined()
    expect(await withoutGit.sessions.sessionInEnvironment(environment, sid('wt'))).toBe(false)
  } finally {
    inWorktree.sessions.dispose()
    withoutGit.sessions.dispose()
  }
})

it('meldet auch, wenn eine Session im Worktree ihren Status wechselt, nicht bei einer im Ordner selbst (worktree-management/21)', async () => {
  vi.useFakeTimers()
  const environment = { path: absolutePath(resolve('/demo')), name: 'demo' }
  const listed = [
    {
      sessionId: sid('wt'),
      cwd: absolutePath(resolve('/demo.worktrees/board-12')),
      summary: 'Im Worktree',
      lastModified: 1
    },
    { sessionId: sid('main'), cwd: environment.path, summary: 'Im Ordner', lastModified: 1 }
  ]
  const page = { id: 1, send: vi.fn(), isDestroyed: () => false } as unknown as Page
  const sessionCwdsChanged = vi.fn()
  const { sessions, listAgents } = sessionsWithFakes(
    () => [{ environment, page } as EnvironmentPage],
    async () => listed,
    { roots: [resolve('/demo.worktrees/board-12')], sessionCwdsChanged }
  )
  const busy = (id: string) => ({ sessionId: sid(id), kind: 'background', status: 'busy', state: 'working' })
  try {
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledTimes(1)
    listAgents.mockResolvedValue([busy('main')] as never)
    await vi.advanceTimersByTimeAsync(5_000)
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledTimes(1)
    listAgents.mockResolvedValue([busy('main'), busy('wt')] as never)
    await vi.advanceTimersByTimeAsync(5_000)
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledTimes(2)
  } finally {
    sessions.dispose()
  }
})

it('merkt die Arbeitsordner der zuletzt gemeldeten Sessions je Umgebung und meldet nur, wenn sie andere sind', async () => {
  const environment = { path: absolutePath(resolve('/demo')), name: 'demo' }
  const cwd = absolutePath(resolve('/demo.worktrees/board-12/src'))
  const listed = [{ sessionId: sid('wt'), cwd, summary: 'Im Worktree', lastModified: 1 }]
  const page = { id: 1, send: vi.fn(), isDestroyed: () => false } as unknown as Page
  const sessionCwdsChanged = vi.fn()
  const { sessions } = sessionsWithFakes(
    () => [{ environment, page } as EnvironmentPage],
    async () => listed,
    { roots: [resolve('/demo.worktrees/board-12')], sessionCwdsChanged }
  )
  try {
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledWith(environment.path)
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledTimes(1)
  } finally {
    sessions.dispose()
  }
})

it('liest nach dem ersten Durchgang des Wächters neu und verbindet die Fortsetzung in einem Unterordner', async () => {
  const path = absolutePath(resolve('demo'))
  const cwd = absolutePath(resolve(path, 'src'))
  const old = sid('vorher')
  const next = sid('nachher')
  const first = { sessionId: old, cwd, summary: 'Titel', lastModified: 1 }
  const more = { sessionId: next, cwd, summary: 'Weiter', lastModified: 2 }
  const list = vi.fn(async () => [first]).mockResolvedValueOnce([])
  const { sessions, changed, data, transcripts } = sessionsWithFakes(undefined, list)
  try {
    expect(await sessions.cwdInEnvironment(path, old)).toBeUndefined()
    expect((await sessions.environmentSessions(path)).map(({ id }) => id)).toEqual([old])
    transcripts.summaryOf = async (id) => (id === old ? { continuedIn: next } : {})
    data.getSessionInfo = async (id) => (id === next ? more : first)
    changed({ kind: 'append', sessionId: old })
    changed({ kind: 'metadata', sessionId: next })
    expect(await sessions.environmentSessions(path)).toMatchObject([{ id: next, replaces: [old] }])
    expect(list).toHaveBeenCalledTimes(2)
  } finally {
    sessions.dispose()
  }
})

it('prüft den Ordner der Leseansicht bei jeder Änderung frisch und fällt bei Unklarheit auf die ganze Liste zurück', async () => {
  const path = absolutePath(resolve('demo'))
  const outside = absolutePath(resolve('fremd'))
  const id = sid('gelesen')
  const row = { sessionId: id, cwd: path, summary: 'Titel', lastModified: 1 }
  const moved = { ...row, cwd: outside }
  const list = vi.fn(async () => [moved]).mockResolvedValueOnce([row])
  const { sessions, data, transcripts } = sessionsWithFakes(undefined, list)
  try {
    await sessions.environmentList(path)
    transcripts.canReadSingle = async () => true
    data.getSessionInfo = async () => row
    expect(await sessions.cwdInEnvironment(path, id)).toBe(path)
    data.getSessionInfo = async () => moved
    expect(await sessions.cwdInEnvironment(path, id)).toBeUndefined()
    expect(list).toHaveBeenCalledOnce()
    transcripts.canReadSingle = async () => false
    data.getSessionInfo = async () => row
    expect(await sessions.cwdInEnvironment(path, id)).toBeUndefined()
    transcripts.canReadSingle = async () => true
    data.getSessionInfo = async () => undefined
    expect(await sessions.cwdInEnvironment(path, id)).toBeUndefined()
    expect(list).toHaveBeenCalledTimes(3)
  } finally {
    sessions.dispose()
  }
})
