import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createBranchWatch, createCheckoutWatch, createWorktrees, createPrepareAgain } from '@src/main/git'
import { routeGit } from '@src/main/ipc/plugins/git/routes/git'
import { worktreeHoldChecks } from '@src/main/ipc/routes/worktree-holds'
import { routeWorktrees } from '@src/main/ipc/routes/worktrees'
import { routeShell } from '@src/main/ipc/routes/shell'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { EnvironmentFiles, EntryKind, Resolved } from '@src/main/ports/environment-files'
import type { GitRun } from '@src/main/ports/git-cli'
import { createTerminals } from '@src/main/terminal'
import { absolutePath, entryPath } from '@src/shared/brands'
import { worktrees as worktreeArea } from '@src/shared/contract/worktrees'
import { shell } from '@src/shared/contract/shell'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakeWorktreeFiles } from '@tests/fakes/worktree-files'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { StopDependencies } from '@src/main/quit'
import { CLEAN, listing } from '@tests/unit/main/git/worktree-watch-fakes'

const repo = '/repo'
const listedFolder = '/verweise/thema'
const realFolder = '/repo/thema'
const sibling = '/repo/anderes'
const size = { cols: 80, rows: 24 }
const firstConnection = '11111111-1111-4111-8111-111111111111'
const nextConnection = '22222222-2222-4222-8222-222222222222'
const occupied = { ok: false, reason: 'running' }
const denied = { ok: false, reason: 'no-folder' }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

function world({ startedAtOnce = true } = {}) {
  const gitFiles = fakeWorktreeFiles([repo, realFolder, sibling])
  gitFiles.links[listedFolder] = realFolder
  const removeWorktree = vi.fn(async (_environment: string, _path: string): Promise<GitRun> => gitOutput(''))
  const cli = {
    ...fakeGitCli({
      listWorktrees: listing([
        { path: listedFolder, branch: 'thema' },
        { path: sibling, branch: 'anderes' }
      ]),
      status: CLEAN,
      countCommits: gitOutput('0\n'),
      isMerged: gitOutput(''),
      deleteBranch: gitOutput('')
    }),
    removeWorktree
  }

  const scopes = createConnectionScopes(vi.fn())
  const ptys = fakePtyPort({ startedAtOnce })
  const platform = {
    shellTerminal: () => ({ file: 'sh', args: [], env: {}, name: 'sh' }),
    claudeTerminal: (args: readonly string[]) => ({ file: 'claude', args: [...args], env: {}, startMarker: null })
  }
  const log = { error: vi.fn(), info: vi.fn() }
  const worktrees = createWorktrees({
    cli,
    files: gitFiles,
    platform: 'posix',
    worktreeProfile: jsonWorktrees({
      ...fakeAppData(),
      read: () => ({
        ok: true,
        value: { [repo]: { [listedFolder]: { commitsOn: 'thema' }, [sibling]: { commitsOn: 'anderes' } } }
      })
    }),
    log,
    rootsChanged: vi.fn()
  })
  const terminals = createTerminals({
    attachSession: ({ attachId }) => platform.claudeTerminal(['attach', attachId!]),
    pty: ptys.port,
    scopeOf: scopes.scopeOf,
    log
  })
  const mainWindow = fakePage(1)
  const worktreeWindow = fakePage(2)
  const registry = {
    environmentOf: ({ id }: Page) => ({
      name: 'Nordlicht',
      path: absolutePath(id === mainWindow.id ? repo : realFolder)
    })
  }
  const kind = vi.fn<EnvironmentFiles['kind']>(async () => 'folder')
  const resolve = vi.fn<EnvironmentFiles['resolve']>(async (environment, entry) => {
    if (typeof entry !== 'string') return { kind: 'outside' }
    const path = absolutePath(`${environment}/${entry}`)
    const target = absolutePath(entry === 'verweis-nach-src' ? `${realFolder}/src` : path)
    return { kind: 'entry', path, target, entry: entryPath(entry) }
  })
  const files = { resolve, kind }
  const shellDependencies = {
    platform,
    terminals,
    registry,
    files,
    scopeOf: scopes.scopeOf,
    // Die Worktrees, wie Git sie nennt; den Beobachter braucht es dafür hier nicht. Reserviert wird echt.
    worktrees: { ...worktrees, rootsOf: () => [listedFolder, sibling] },
    pathPlatform: 'posix' as const
  }
  const route = routeHarness<Page>((router) => {
    const checkouts = createCheckoutWatch()
    const shellRoutes = routeShell(router, shellDependencies)
    // Aufräumen meldet die Erweiterung Worktrees an, mit demselben, was Worktrees hält (erweiterungen/08).
    const activityParts = {
      platform: 'posix' as const,
      sessions: { environmentSessions: async () => [] },
      terminals,
      // Ohne Sessions im Worktree beendet Aufräumen keine.
      stop: {} as StopDependencies
    }
    const prepared = { ...worktrees, prepare: vi.fn() }
    const holds = worktreeHoldChecks({
      prepareAgain: createPrepareAgain({
        worktrees: prepared,
        prepare: (...args) => prepared.prepare(...args),
        files: { ...gitFiles, readText: async () => undefined } as never,
        platform: activityParts.platform
      }),
      sessions: activityParts.sessions,
      terminals,
      stop: activityParts.stop
    })
    const worktreeRoutes = routeWorktrees(router, {
      worktrees,
      registry,
      shell: { openPath: async () => null },
      held: holds.held
    })
    const gitRoutes = routeGit(
      router,
      { ...gitFiles, readText: async () => undefined },
      cli,
      registry,
      scopes.scopeOf,
      createBranchWatch(checkouts),
      checkouts,
      {
        reviewProfile: jsonReviews(fakeAppData()),
        // Vorbereiten kommt hier nicht vor.
        worktrees: { ...worktrees, prepare: vi.fn() },
        platform: 'posix',
        shell: { openPath: async () => null },
        sessions: { environmentSessions: async () => [] },
        terminals,
        // Ohne Sessions im Worktree beendet Aufräumen keine.
        stop: {} as StopDependencies,
        approvals: { commandsOf: () => undefined, revoke: () => false },
        previews: { showPreview: () => {}, begin: () => () => true }
      }
    )
    return {
      dispose() {
        worktreeRoutes.dispose()
        shellRoutes.dispose()
        gitRoutes.dispose()
      }
    }
  })

  return {
    scopes,
    ptys,
    resolve,
    kind,
    removeWorktree,
    worktreeWindow,
    cleanUp: () => route.call(worktreeArea.cleanUp, { path: listedFolder }, mainWindow),
    open: (folder?: string, connection = firstConnection) =>
      route.call(
        shell.open,
        { shellId: 's1', size, connection, ...(folder === undefined ? {} : { folder }) },
        worktreeWindow
      ),
    openSibling: () => route.call(shell.open, { shellId: 's2', size, folder: 'anderes' }, mainWindow),
    /** „Im Terminal öffnen“ (worktree-management/22): aus dem Hauptfenster, mit dem Pfad, wie Git ihn nennt. */
    openInWorktree: () => route.call(shell.open, { shellId: 's3', size, worktree: listedFolder }, mainWindow),
    kept: () => route.call(shell.kept, undefined, worktreeWindow),
    close: () => route.send(shell.forget, { shellId: 's1' }, worktreeWindow),
    dispose() {
      scopes.dispose()
      for (const pty of ptys.spawned) pty.exit()
    }
  }
}

describe('Shell-Start und Aufräumen eines Worktrees (worktree-management/15)', () => {
  it('verweigert den Shell-Start im Worktree, während Git ihn entfernt; ein Nachbarordner bleibt frei', async () => {
    const app = world()
    const removing = deferred<void>()
    const release = deferred<GitRun>()
    app.removeWorktree.mockImplementationOnce(async () => {
      removing.resolve()
      return release.promise
    })
    const cleaned = app.cleanUp()
    try {
      await Promise.race([
        removing.promise,
        cleaned.then((result) => {
          throw new Error(`Aufräumen endete vor dem Entfernen: ${JSON.stringify(result)}`)
        })
      ])
      await expect(app.open()).resolves.toEqual(denied)
      await expect(app.openSibling()).resolves.toMatchObject({ ok: true, folder: sibling })
      expect(app.ptys.spawned.map(({ request }) => request.cwd)).toEqual([sibling])
      expect(app.removeWorktree).toHaveBeenCalledExactlyOnceWith(repo, listedFolder)
    } finally {
      release.resolve(gitOutput(''))
      await cleaned
      app.dispose()
    }
  })

  it('reserviert den kanonischen Ordner während der Typprüfung; Schließen gibt ihn vor der verspäteten Antwort frei', async () => {
    const app = world()
    const checking = deferred<void>()
    const release = deferred<EntryKind>()
    app.kind.mockImplementationOnce(async () => {
      checking.resolve()
      return release.promise
    })
    const opening = app.open('verweis-nach-src')
    try {
      await Promise.race([
        checking.promise,
        opening.then((result) => {
          throw new Error(`Start endete vor der Typprüfung: ${JSON.stringify(result)}`)
        })
      ])
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      expect(app.removeWorktree).not.toHaveBeenCalled()
      app.close()
      await expect(opening).resolves.toEqual({ ok: false, reason: 'cancelled' })
      await expect(app.cleanUp()).resolves.toEqual({ ok: true })
      release.resolve('folder')
      await new Promise<void>((done) => setImmediate(done))
      expect(app.ptys.spawned).toHaveLength(0)
    } finally {
      release.resolve('folder')
      await opening
      app.dispose()
    }
  })

  it('prüft nach einer alten Auflösung den durch Git inzwischen entfernten Ordner noch einmal', async () => {
    const app = world()
    const old = await app.resolve(absolutePath(realFolder), 'verweis-nach-src')
    const resolution = deferred<Resolved>()
    app.resolve.mockReturnValueOnce(resolution.promise)
    const opening = app.open('verweis-nach-src')
    try {
      expect(app.resolve).toHaveBeenLastCalledWith(realFolder, 'verweis-nach-src')
      await expect(app.cleanUp()).resolves.toEqual({ ok: true })
      app.kind.mockResolvedValueOnce({ reason: 'missing' })
      resolution.resolve(old)
      await expect(opening).resolves.toEqual(denied)
      expect(app.kind).toHaveBeenCalledExactlyOnceWith(realFolder, 'verweis-nach-src')
      expect(app.ptys.spawned).toHaveLength(0)
    } finally {
      resolution.resolve(old)
      await opening
      app.dispose()
    }
  })

  it('hält die Belegung über Reload und Fristablauf bis zum bestätigten Ende der alten Shell', async () => {
    vi.useFakeTimers()
    const app = world()
    try {
      await expect(app.open()).resolves.toMatchObject({ ok: true, folder: realFolder })
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      app.scopes.endScopeOf(app.worktreeWindow, 'reload')
      await expect(app.kept()).resolves.toMatchObject([{ shellId: 's1', folder: realFolder, ended: false }])
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      await expect(app.open(undefined, nextConnection)).resolves.toMatchObject({ ok: true, folder: realFolder })
      expect(app.ptys.spawned).toHaveLength(1)

      app.close()
      await vi.advanceTimersByTimeAsync(9_000)
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      expect(app.removeWorktree).not.toHaveBeenCalled()
      app.ptys.last().exit()
      await expect(app.cleanUp()).resolves.toEqual({ ok: true })
    } finally {
      app.dispose()
      vi.useRealTimers()
    }
  })

  it.each(['host-lost', 'start-timeout'] as const)(
    'hält nach %s ohne Prozessnachweis den Ordner belegt',
    async (kind) => {
      const app = world()
      try {
        await app.open()
        app.ptys.last().exit({ kind })
        await expect(app.cleanUp()).resolves.toEqual(occupied)
        expect(app.removeWorktree).not.toHaveBeenCalled()
      } finally {
        app.dispose()
      }
    }
  )

  it('gibt den Ordner nach einem belegten Fehler vor dem Spawn zum Aufräumen frei', async () => {
    const app = world({ startedAtOnce: false })
    try {
      await app.open()
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      app.ptys.last().exit({ kind: 'open-failed', error: 'Start gescheitert' })
      await expect(app.cleanUp()).resolves.toEqual({ ok: true })
    } finally {
      app.dispose()
    }
  })

  it.each([
    { remove: { reason: 'timeout' }, result: 'timeout' },
    { remove: { reason: 'failed' }, result: 'remove-refused' }
  ] as const)('hält nach $result ohne Git-Prozessnachweis die Startfreigabe zurück', async ({ remove, result }) => {
    const app = world()
    try {
      app.removeWorktree.mockResolvedValueOnce(remove)
      await expect(app.cleanUp()).resolves.toEqual({ ok: false, reason: result })
      await expect(app.open()).resolves.toEqual(denied)
      await expect(app.openSibling()).resolves.toMatchObject({ ok: true, folder: sibling })
      expect(app.ptys.spawned.map(({ request }) => request.cwd)).toEqual([sibling])
    } finally {
      app.dispose()
    }
  })

  it("„Im Terminal öffnen“ startet in Git's Schreibweise und hält das Aufräumen am kanonischen Ordner auf", async () => {
    const app = world()
    try {
      await expect(app.openInWorktree()).resolves.toMatchObject({ ok: true, folder: listedFolder })
      expect(app.ptys.last().request.cwd).toBe(listedFolder)
      await expect(app.cleanUp()).resolves.toEqual(occupied)
      expect(app.removeWorktree).not.toHaveBeenCalled()
    } finally {
      app.dispose()
    }
  })

  it('„Im Terminal öffnen“ startet nicht, während Git den Worktree entfernt', async () => {
    const app = world()
    const removing = deferred<void>()
    const release = deferred<GitRun>()
    app.removeWorktree.mockImplementationOnce(async () => {
      removing.resolve()
      return release.promise
    })
    try {
      const cleaned = app.cleanUp()
      await removing.promise
      await expect(app.openInWorktree()).resolves.toEqual(denied)
      release.resolve(gitOutput(''))
      await expect(cleaned).resolves.toEqual({ ok: true })
    } finally {
      release.resolve(gitOutput(''))
      app.dispose()
    }
  })

  it('gibt den Ordner nach einer belegten Verweigerung von Git wieder für Shells frei', async () => {
    const app = world()
    try {
      app.removeWorktree.mockResolvedValueOnce(gitOutput('', 1))
      await expect(app.cleanUp()).resolves.toEqual({ ok: false, reason: 'remove-refused' })
      await expect(app.open()).resolves.toMatchObject({ ok: true, folder: realFolder })
    } finally {
      app.dispose()
    }
  })
})
