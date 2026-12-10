/**
 * Der Abbau der Sessions-Daten (technik/148): Nach `dispose()` ist kein Zeitgeber
 * aus `sessions/` mehr offen, und die Wächter über Transkripte und Archiv sind zu.
 */
import { resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { createSessions } from '../../../../src/main/sessions/sessions'
import type { AppData } from '../../../../src/main/ports/app-data'
import type {
  ClaudeData,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex
} from '../../../../src/main/ports/claude-data'
import type { WindowRegistry } from '../../../../src/main/ports/window-registry'
import type { Page } from '../../../../src/main/ports/page'
import type { SessionList } from '../../../../src/shared/session'
import { sessions as contract } from '../../../../src/shared/contract/sessions'

type EnvironmentPage = ReturnType<WindowRegistry['environmentPages']>[number]

afterEach(() => {
  vi.useRealTimers()
})

function sessionsWithFakes(
  environmentPages: () => EnvironmentPage[] = () => [],
  {
    listed = [],
    roots = [],
    removed = [],
    sessionCwdsChanged
  }: {
    listed?: LocatedSession[]
    roots?: string[]
    removed?: string[]
    sessionCwdsChanged?: (path: string) => void
  } = {}
) {
  let transcriptChanged: (change?: TranscriptChange) => void = () => {}
  const transcripts = {
    summaryOf: async () => ({}),
    neighboursOf: () => [],
    subagentsOf: async () => [],
    startedSessionsOf: async () => [],
    launchedFrom: async () => undefined,
    clearedFrom: async () => undefined,
    modifiedAt: () => undefined,
    close: vi.fn()
  } as unknown as TranscriptIndex
  const archive = { isArchived: () => false, close: vi.fn() }
  const listAgents = vi.fn(async () => [])
  /** Wer gerade auf die Terminals hört (`onAttachmentsChanged` in `terminals.ts`). */
  const attachments = new Set<(exitedId?: string) => void>()
  const data = {
    listSessions: async () => listed,
    watchTranscripts: async (changed: (change?: TranscriptChange) => void) => {
      transcriptChanged = changed
      return transcripts
    },
    watchDesktopArchive: async () => archive,
    watchJobs: async () => ({ close: vi.fn() })
  } as unknown as ClaudeData
  const sessions = createSessions({
    // Unter Windows gibt es auch den Zeitgeber für die Titel.
    platform: { id: 'win32' },
    cli: { listAgents },
    data,
    appData: { read: () => undefined, setKey: vi.fn() } as unknown as AppData,
    registry: { startPage: () => null, environmentPages, showAttention: vi.fn(), focusedPage: () => null },
    onFocus: () => ({ dispose: vi.fn() }),
    isAttached: () => false,
    onAttachmentsChanged: (listener) => {
      attachments.add(listener)
      return { dispose: () => void attachments.delete(listener) }
    },
    isStopping: () => false,
    recentEnvironments: () => [],
    worktreeRootsOf: () => roots,
    removedWorktreesOf: () => removed,
    ...(sessionCwdsChanged && { sessionCwdsChanged }),
    log: { error: vi.fn() }
  })
  return {
    sessions,
    transcripts,
    archive,
    listAgents,
    attachments,
    changed: (change?: TranscriptChange) => transcriptChanged(change)
  }
}

it('nach dispose läuft kein Zeitgeber der Sessions mehr: Abfrage, Melden und Titel', async () => {
  vi.useFakeTimers()
  const { sessions, transcripts, archive, listAgents, changed } = sessionsWithFakes()
  // Startet die Abfrage des Status und die Wächter.
  await sessions.continuationOf('s1')
  await sessions.sessionOverviews()
  changed('append')
  await vi.advanceTimersByTimeAsync(0)
  // Abfrage, Melden und Titel: drei Zeitgeber.
  expect(vi.getTimerCount()).toBe(3)

  sessions.dispose()
  sessions.schedulePush()
  changed('append')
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
  sessions.forgetLocation('s1')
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
  const answered = await sessions.environmentList(environment.path)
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

  for (const listener of attachments) listener('s1')
  await vi.advanceTimersByTimeAsync(1_000)
  expect(sent).toHaveLength(1)

  sessions.dispose()
  expect(attachments.size).toBe(0)
})

it('eine Session in einem aufgeräumten Worktree: Ihr Verlauf bleibt lesbar, Fortsetzen erkennt den Ort', async () => {
  const environment = resolve('/demo')
  const removed = resolve('/demo.worktrees/board-12')
  const cwd = resolve('/demo.worktrees/board-12/src')
  const listed = [{ sessionId: 'wt', cwd, summary: 'Im Worktree', lastModified: 1 }]
  const { sessions } = sessionsWithFakes(undefined, { listed, removed: [removed] })
  try {
    expect(await sessions.cwdInEnvironment(environment, 'wt')).toBe(cwd)
    expect(sessions.inRemovedWorktree(environment, cwd)).toBe(true)
    expect(sessions.inRemovedWorktree(environment, resolve('/demo/src'))).toBe(false)
  } finally {
    sessions.dispose()
  }
})

it('eine Session in einem Worktree neben dem Ordner gehört zur Umgebung: Anhängen und Fortsetzen finden sie', async () => {
  // Pfade des Systems: Die Zuordnung folgt den Regeln von `pathPlatform`.
  const environment = resolve('/demo')
  const worktree = resolve('/demo.worktrees/board-12')
  const cwd = resolve('/demo.worktrees/board-12/src')
  const listed = [{ sessionId: 'wt', cwd, summary: 'Im Worktree', lastModified: 1 }]
  const inWorktree = sessionsWithFakes(undefined, { listed, roots: [worktree] })
  const withoutGit = sessionsWithFakes(undefined, { listed })
  try {
    expect(await inWorktree.sessions.cwdInEnvironment(environment, 'wt')).toBe(cwd)
    expect(await inWorktree.sessions.sessionInEnvironment(environment, 'wt')).toBe(true)
    expect(await withoutGit.sessions.cwdInEnvironment(environment, 'wt')).toBeUndefined()
    expect(await withoutGit.sessions.sessionInEnvironment(environment, 'wt')).toBe(false)
  } finally {
    inWorktree.sessions.dispose()
    withoutGit.sessions.dispose()
  }
})

it('merkt die Arbeitsordner der zuletzt gemeldeten Sessions je Umgebung und meldet nur, wenn sie andere sind', async () => {
  const environment = { path: resolve('/demo'), name: 'demo' }
  const cwd = resolve('/demo.worktrees/board-12/src')
  const listed = [{ sessionId: 'wt', cwd, summary: 'Im Worktree', lastModified: 1 }]
  const page = { id: 1, send: vi.fn(), isDestroyed: () => false } as unknown as Page
  const sessionCwdsChanged = vi.fn()
  const { sessions } = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage], {
    listed,
    roots: [resolve('/demo.worktrees/board-12')],
    sessionCwdsChanged
  })
  try {
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledWith(environment.path)
    await sessions.pushNow()
    expect(sessionCwdsChanged).toHaveBeenCalledTimes(1)
  } finally {
    sessions.dispose()
  }
})
