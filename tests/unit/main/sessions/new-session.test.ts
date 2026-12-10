import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Page } from '../../../../src/main/ports/page'
import { useLanguage } from '../../../../src/shared/i18n/current'
import { claudeCli } from '../../../../src/main/adapters/claude-cli'
import { claudeData } from '../../../../src/main/adapters/claude-data'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import { startNewSession, type NewSessionDependencies } from '../../../../src/main/sessions/new-session'
import { createTerminals } from '../../../../src/main/terminal/terminals'
import { fakePtyPort } from '../../../fakes/pty'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import type { ClaudeProcess } from '../../../../src/main/ports/claude-cli'
import { fakeFileWatcher } from '../../../fakes/file-watcher'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Der Zugang zu den Sessions, einer für alle Fälle wie im Zusammenbau (sessions/48). */
const terminals = createTerminals({
  platform: { claudeTerminal: (args) => ({ file: 'claude', args: [...args], env: {}, startMarker: null }) },
  pty: fakePtyPort().port,
  log: { info: vi.fn() },
  scopeOf: scopes.scopeOf
})

/**
 * Was ein Anhängen von `asking` aus dem Start bekäme: `false`, wenn ein anderes
 * Fenster die Session reserviert hat; sonst die kurze ID aus dem eigenen Start.
 * Es wartet wie die Route auf offene Starts und hängt nicht wirklich an.
 */
async function mayAttach(
  sessionId: string,
  asking: Page,
  environment?: string
): Promise<false | { attachId?: string | undefined }> {
  let found: { attachId?: string | undefined } | undefined
  await terminals.attachSession(sessionId, { cols: 80, rows: 24 }, asking, {
    environment,
    lookUp: async () => undefined,
    check: async ({ attachId }) => {
      found = { attachId }
      return false
    }
  })
  return found ?? false
}

/** Gibt frei, was das Fenster noch nicht angehängt hat: Sein Bereich endet. */
const releaseNewSessionsOf = (owner: Page): void => scopes.endScopeOf(owner)

/** Wie auf dem System, auf dem der Test läuft. */
const host: 'win32' | 'darwin' = process.platform === 'win32' ? 'win32' : 'darwin'

/**
 * Worktrees wie in einem Ordner ohne Git: keine vorhandenen, kein neuer.
 * Was der Agent über einen Worktree erfährt, nennt nur seinen Namen.
 */
function noWorktrees(): NewSessionDependencies['worktrees'] {
  return {
    rootsOf: () => [],
    locationFolderOf: () => undefined,
    create: vi.fn(async () => ({ reason: 'unavailable' as const })),
    prepare: vi.fn(async () => ({ ok: true as const })),
    agentWorktreeOf: async (_environment, path) => ({ name: basename(path), branch: '', base: '' })
  }
}

/** Ein Start mit diesem `runClaude`. Die Jobs von `claude --bg` liegen unter `claudeDir`. */
function dependencies(
  runClaude: ClaudeProcess['runClaude'],
  sessionIdOf: NewSessionDependencies['sessionIdOf'] = async () => undefined,
  claudeDir = import.meta.dirname
): NewSessionDependencies {
  const places = {
    claudeDir: () => claudeDir,
    desktopSessionsDirs: () => [],
    managedSettingsDir: () => claudeDir,
    readsLocalSettingsAtRepositoryRoot: false
  }
  return {
    platform: { id: host },
    cli: claudeCli({ runClaude }),
    data: claudeData(places, { error: vi.fn(), info: vi.fn() }, fakeFileWatcher()),
    files: environmentFiles,
    sessionIdOf,
    terminals,
    worktrees: noWorktrees()
  }
}

describe.skipIf(process.platform !== 'win32')('Identifikation einer neuen Windows-Session', () => {
  const attachId = 'c0ffee12'
  const sessionId = `${attachId}-aaaa-4bbb-8ccc-123456789012`

  it.each([
    { test: 'verwendet den bestätigten Job', override: {}, cliFallback: false },
    { test: 'fragt bei einem älteren Job neu ab', override: { createdAt: '2021-01-01' }, cliFallback: true },
    {
      test: 'fragt bei einem Job in einem anderen Ordner neu ab',
      override: { cwd: 'C:\\anderes-projekt' },
      cliFallback: true
    },
    {
      test: 'fragt bei einer abweichenden ID neu ab',
      override: { sessionId: '00000000-0000-4000-8000-000000000001' },
      cliFallback: true
    },
    { test: 'fragt bei einem beendeten Job neu ab', override: { state: 'stopped' }, cliFallback: true }
  ])('$test', async ({ override, cliFallback }) => {
    const root = await mkdtemp(join(tmpdir(), 'minimap-new-session-'))
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const lookup = vi.fn(async () => sessionId)
    try {
      const cwd = await realpath(root)
      const job = join(cwd, 'jobs', attachId)
      await mkdir(job, { recursive: true })
      const result = await startNewSession(
        dependencies(
          async () => {
            await writeFile(
              join(job, 'state.json'),
              JSON.stringify({
                sessionId,
                cwd,
                createdAt: new Date().toISOString(),
                state: 'working',
                ...override
              })
            )
            return { stdout: `backgrounded · ${attachId}`, stderr: '', exitCode: 0 }
          },
          lookup,
          cwd
        ),
        cwd,
        { folder: '' },
        owner
      )
      expect(result).toEqual({ ok: true, sessionId })
      expect(lookup).toHaveBeenCalledTimes(cliFallback ? 1 : 0)
      // Das Fenster hängt sie mit der kurzen ID aus dem Start an, ein anderes nicht.
      expect(await mayAttach(sessionId, { id: pageId(), isDestroyed: () => false } as Page)).toBe(false)
      expect(await mayAttach(sessionId, owner)).toEqual({ attachId })
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  })
})

describe('Warten auf offene Starts (sessions/46)', () => {
  const environmentA = import.meta.dirname
  /** Eine Geschwisterumgebung: Keine enthält die andere. */
  const environmentB = join(import.meta.dirname, '..', 'ipc')
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  const page = (): Page => ({ id: pageId(), isDestroyed: () => false }) as Page

  /** Ein Start, der im Start-Terminal auf den Nutzer wartet, bis `finish` ihn beendet. */
  function openStart(owner: Page, environment: string): { finish: () => void; result: Promise<unknown> } {
    let finish = (): void => {}
    const waiting = new Promise<void>((resolve) => (finish = resolve))
    const result = startNewSession(
      dependencies(runClaude, async () => 'neue-session'),
      environment,
      { folder: '' },
      owner,
      () => {},
      async () => {
        await waiting
        return { stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }
      }
    )
    return { finish, result }
  }

  /** `'wartet'`, wenn `mayAttach` nach kurzer Zeit nicht antwortet. */
  async function answerOrWait(attached: ReturnType<typeof mayAttach>): Promise<'wartet' | Awaited<typeof attached>> {
    return Promise.race([attached, new Promise<'wartet'>((resolve) => setTimeout(() => resolve('wartet'), 50))])
  }

  it('ein Start in Fenster A hält das Anhängen in Fenster B einer anderen Umgebung nicht auf', async () => {
    const a = page()
    const b = page()
    const start = openStart(a, environmentA)
    try {
      expect(await answerOrWait(mayAttach('andere-session', b, environmentB))).toEqual({ attachId: undefined })
    } finally {
      start.finish()
      await start.result
      releaseNewSessionsOf(a)
    }
  })

  it('ein Start in derselben Umgebung hält das Anhängen auf, bis er eine ID hat', async () => {
    const a = page()
    const b = page()
    const start = openStart(a, environmentA)
    try {
      const attached = mayAttach('neue-session', b, environmentA)
      expect(await answerOrWait(attached)).toBe('wartet')
      start.finish()
      // Danach gehört die Session Fenster A: B darf sie nicht anhängen.
      expect(await attached).toBe(false)
      expect(await mayAttach('neue-session', a, environmentA)).toEqual({ attachId: 'e122b841' })
    } finally {
      start.finish()
      await start.result
      releaseNewSessionsOf(a)
    }
  })

  it.each([
    ['in einem Unterordner der Umgebung des Fragenden', join(environmentA, '..')],
    ['in einem Oberordner der Umgebung des Fragenden', join(environmentA, 'unterordner')]
  ])('ein Start %s hält das Anhängen auf: Seine Session kann zu beiden gehören', async (_, askingEnvironment) => {
    const a = page()
    const start = openStart(a, environmentA)
    try {
      expect(await answerOrWait(mayAttach('andere-session', page(), askingEnvironment))).toBe('wartet')
    } finally {
      start.finish()
      await start.result
      releaseNewSessionsOf(a)
    }
  })

  it('ohne bekannte Umgebung des Fragenden wartet es wie bisher auf jeden Start', async () => {
    const a = page()
    const start = openStart(a, environmentA)
    try {
      expect(await answerOrWait(mayAttach('andere-session', page()))).toBe('wartet')
    } finally {
      start.finish()
      await start.result
      releaseNewSessionsOf(a)
    }
  })
})

describe('Fehler beim Start einer Claude-Session', () => {
  const folder = import.meta.dirname
  const owner = { id: pageId() } as Page

  it('erkennt den Vertrauensfehler, den ein Terminal in der App lösen kann', async () => {
    const start = startNewSession(
      dependencies(async () => ({
        stdout: '',
        stderr: '\u001b[31mWorkspace not trusted. Run `claude` once and accept the trust prompt.\u001b[0m\r\n',
        exitCode: 1
      })),
      folder,
      { folder: '' },
      owner
    )

    expect(await start).toMatchObject({
      ok: false,
      failure: { kind: 'workspace-trust', message: 'Claude Code verlangt eine Bestätigung für diesen Ordner.' }
    })
  })

  it('erkennt den unbestätigten Hinweis zu bypassPermissions', async () => {
    const start = startNewSession(
      dependencies(async () => ({
        stdout: '',
        stderr:
          '--bg with bypassPermissions requires accepting the disclaimer first. ' +
          'Run `claude --dangerously-skip-permissions` once interactively.\r\n',
        exitCode: 1
      })),
      folder,
      { folder: '' },
      owner
    )

    expect(await start).toMatchObject({
      ok: false,
      failure: {
        kind: 'bypass-disclaimer',
        message: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.'
      }
    })
  })

  it('behält die Diagnose für andere Startfehler bei', async () => {
    const start = startNewSession(
      dependencies(async () => ({ stdout: '', stderr: 'Could not start the daemon.', exitCode: 2 })),
      folder,
      { folder: '' },
      owner
    )

    expect(await start).toMatchObject({
      ok: false,
      failure: { kind: 'cli-failed', message: expect.stringContaining('Could not start the daemon.') }
    })
  })

  it('meldet auf Englisch, wenn die App Englisch spricht, und hängt die Ausgabe von claude roh an', async () => {
    useLanguage('en')
    try {
      const run = (stderr: string) =>
        startNewSession(
          dependencies(async () => ({ stdout: '', stderr, exitCode: 1 })),
          folder,
          { folder: '' },
          owner
        )

      expect(await run('Workspace not trusted. Run `claude` once.')).toMatchObject({
        ok: false,
        failure: { kind: 'workspace-trust', message: 'Claude Code wants you to confirm that you trust this folder.' }
      })
      expect(await run('--bg with bypassPermissions requires accepting the disclaimer first.')).toMatchObject({
        ok: false,
        failure: {
          kind: 'bypass-disclaimer',
          message: 'Claude Code wants you to confirm before it works without asking.'
        }
      })
      const viaTerminal = async () => ({ stdout: '❯ No, exit', stderr: '', exitCode: 1 })
      expect(
        await startNewSession(dependencies(vi.fn()), folder, { folder: '' }, owner, () => {}, viaTerminal)
      ).toMatchObject({
        ok: false,
        failure: { kind: 'ended-in-terminal', message: '"claude --bg" exited without a new session (exit code 1).' }
      })
      expect(await run('Could not start the daemon.')).toMatchObject({
        ok: false,
        failure: { kind: 'cli-failed', message: '"claude --bg" failed (exit code 1).\nCould not start the daemon.' }
      })
    } finally {
      useLanguage('de')
    }
  })
})

describe('Start im Terminal, in dem Claude Code selbst fragt', () => {
  const folder = import.meta.dirname
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))

  it('liest die ID auch hinter dem Fenstertitel und ohne Zeilenanfang', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const lookup = vi.fn(async (attachId: string) => (attachId === 'e122b841' ? 'volle-id' : undefined))
    const viaTerminal = vi.fn(async () => ({
      // Rückfrage, Titel mit Pfad samt „\“, Schreibmarke statt Zeilenumbruch.
      stdout:
        'Yes, I trust this folder\x1b[2J\x1b]0;C:\\Users\\x\\claude.exe\x07\x1b[3;1Hbackgrounded · e122b841 · Entwurf',
      stderr: '',
      exitCode: 0
    }))
    try {
      const result = await startNewSession(
        dependencies(runClaude, lookup),
        folder,
        { folder: '', name: 'Entwurf' },
        owner,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Entwurf'], folder, undefined, undefined)
      expect(runClaude).not.toHaveBeenCalled()
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('zwei Objekte mit derselben id sind ein Fenster (technik/74)', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const same = { ...owner }
    const viaTerminal = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    try {
      const result = await startNewSession(
        dependencies(runClaude, async () => 'gleiche-id'),
        folder,
        { folder: '' },
        owner,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'gleiche-id' })
      expect(await mayAttach('gleiche-id', { id: pageId(), isDestroyed: () => false } as Page)).toBe(false)
      expect(await mayAttach('gleiche-id', same)).toEqual({ attachId: 'e122b841' })
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('bietet nach einem Abbruch im Terminal die Bestätigung wieder an', async () => {
    const viaTerminal = vi.fn(async () => ({ stdout: '❯ No, exit', stderr: '', exitCode: 1 }))
    const result = await startNewSession(
      dependencies(runClaude),
      folder,
      { folder: '' },
      { id: pageId() } as Page,
      () => {},
      viaTerminal
    )
    expect(result).toMatchObject({
      ok: false,
      failure: { kind: 'ended-in-terminal', message: expect.stringContaining('ohne neue Session aufgehört') }
    })
  })
})

describe('Start mit bypassPermissions: den Hinweis im Terminal bestätigen', () => {
  const input = { folder: '', permissionMode: 'bypassPermissions' } as const
  const bgArgs = ['--bg', '--permission-mode=bypassPermissions']
  const disclaimer = {
    stdout: '',
    stderr:
      '--bg with bypassPermissions requires accepting the disclaimer first. Run `claude --dangerously-skip-permissions` once interactively.',
    exitCode: 1
  }
  const backgrounded = { stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }

  /** Ein leerer Ordner für die Daten von Claude Code und ein Ordner zum Starten. */
  async function withFolders(test: (claudeDir: string, cwd: string) => Promise<void>): Promise<void> {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-bypass-')))
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    try {
      await test(root, root)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  }

  const lookup = async (attachId: string) => (attachId === 'e122b841' ? 'volle-id' : undefined)

  it('zeigt den Hinweis interaktiv, beendet nach der Bestätigung und startet dann', () =>
    withFolders(async (claudeDir, cwd) => {
      const runClaude = vi.fn(async () => disclaimer)
      const viaTerminal = vi.fn(async (args: readonly string[], _cwd: string, stop?: AbortSignal) => {
        if (args.includes('--bg')) return backgrounded
        // Der Nutzer bestätigt: Claude Code schreibt die Einstellung und läuft weiter, bis die App es beendet.
        await writeFile(join(claudeDir, 'settings.json'), JSON.stringify({ skipDangerousModePermissionPrompt: true }))
        await new Promise<void>((resolve) => stop?.addEventListener('abort', () => resolve()))
        return { stdout: '', stderr: '', exitCode: 0 }
      })
      const result = await startNewSession(
        dependencies(runClaude, lookup, claudeDir),
        cwd,
        input,
        { id: pageId(), isDestroyed: () => false } as Page,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal.mock.calls.map(([args]) => args)).toEqual([['--dangerously-skip-permissions'], bgArgs])
    }))

  it('bleibt beim Fehler stehen, wenn der Nutzer den Hinweis ablehnt', () =>
    withFolders(async (claudeDir, cwd) => {
      const viaTerminal = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
      const result = await startNewSession(
        dependencies(
          vi.fn(async () => disclaimer),
          lookup,
          claudeDir
        ),
        cwd,
        input,
        { id: pageId() } as Page,
        () => {},
        viaTerminal
      )
      expect(result).toMatchObject({
        ok: false,
        failure: { kind: 'cli-failed', message: expect.stringContaining('nicht bestätigt') }
      })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(
        ['--dangerously-skip-permissions'],
        cwd,
        expect.any(AbortSignal),
        undefined
      )
    }))

  it('startet ohne Terminal, wenn der Hinweis schon bestätigt ist', () =>
    withFolders(async (claudeDir, cwd) => {
      const viaTerminal = vi.fn()
      const result = await startNewSession(
        dependencies(
          vi.fn(async () => backgrounded),
          lookup,
          claudeDir
        ),
        cwd,
        input,
        { id: pageId(), isDestroyed: () => false } as Page,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).not.toHaveBeenCalled()
    }))

  it('fragt im Terminal nach dem Ordner, wenn das der Grund ist', () =>
    withFolders(async (claudeDir, cwd) => {
      const untrusted = { stdout: '', stderr: 'Workspace not trusted. Run `claude` once.', exitCode: 1 }
      const viaTerminal = vi.fn(async () => backgrounded)
      const result = await startNewSession(
        dependencies(
          vi.fn(async () => untrusted),
          lookup,
          claudeDir
        ),
        cwd,
        input,
        { id: pageId(), isDestroyed: () => false } as Page,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(bgArgs, cwd, undefined, undefined)
    }))
})

describe('Start im Worktree (worktree-management/04)', () => {
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? 'volle-id' : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })

  /** Ein Ordner für den Worktree, wie Git ihn angelegt hätte. */
  async function worktreeFolder(): Promise<string> {
    return realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
  }

  function withWorktrees(
    create: NonNullable<NewSessionDependencies['worktrees']>['create'],
    roots: string[] = []
  ): NewSessionDependencies {
    return { ...dependencies(runClaude, lookup), worktrees: { ...noWorktrees(), rootsOf: () => roots, create } }
  }

  it('legt den Worktree an und startet claude --bg mit ihm als Startordner', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await worktreeFolder()
    const create = vi.fn(async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' }))
    const phases: string[] = []
    const viaTerminal = vi.fn(started)
    try {
      const request = { kind: 'new' as const, base: 'main', short: '7f3a' }
      const result = await startNewSession(
        withWorktrees(create),
        import.meta.dirname,
        { folder: '', name: 'Im Worktree' },
        owner,
        (phase) => phases.push(phase),
        viaTerminal,
        request
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(create).toHaveBeenCalledWith(import.meta.dirname, request)
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Im Worktree'], path, undefined, {
        MINIMAP_WORKTREE: basename(path),
        MINIMAP_WORKTREE_BRANCH: '',
        MINIMAP_WORKTREE_BASE: ''
      })
      expect(phases).toEqual(['worktree', 'launching', 'discovering'])
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('scheitert der Start danach, nennt das Ergebnis den Worktree, der bleibt', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await worktreeFolder()
    try {
      const result = await startNewSession(
        withWorktrees(async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' })),
        import.meta.dirname,
        { folder: '' },
        owner,
        () => {},
        async () => ({ stdout: '❯ No, exit', stderr: '', exitCode: 1 }),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toMatchObject({ ok: false, failure: { kind: 'ended-in-terminal' }, worktree: path })
    } finally {
      await rm(path, { recursive: true, force: true })
    }
  })

  it('entsteht der Worktree nicht, startet nichts, und der Grund steht als Wort da', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const result = await startNewSession(
      withWorktrees(async () => ({ reason: 'exit' as const, detail: '128\nfatal: invalid reference: nope' })),
      import.meta.dirname,
      { folder: '' },
      owner,
      () => {},
      viaTerminal,
      { kind: 'new', base: 'nope', short: '7f3a' }
    )
    expect(result).toEqual({
      ok: false,
      failure: {
        kind: 'cli-failed',
        message: 'Der Worktree wurde nicht angelegt: Git lehnte ab.\n128\nfatal: invalid reference: nope'
      }
    })
    expect(viaTerminal).not.toHaveBeenCalled()
  })

  it('ein vorhandener Worktree der Umgebung ist der Startordner', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await worktreeFolder()
    const create = vi.fn()
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        withWorktrees(create, [path]),
        import.meta.dirname,
        { folder: '' },
        owner,
        () => {},
        viaTerminal,
        { kind: 'existing', path }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledWith(
        ['--bg'],
        path,
        undefined,
        expect.objectContaining({ MINIMAP_WORKTREE: basename(path) })
      )
      expect(create).not.toHaveBeenCalled()
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('einen Ordner, der kein Worktree der Umgebung ist, nimmt es nicht', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const result = await startNewSession(
      withWorktrees(vi.fn(), ['/repo.worktrees/a']),
      import.meta.dirname,
      { folder: '' },
      owner,
      () => {},
      viaTerminal,
      { kind: 'existing', path: tmpdir() }
    )
    expect(result).toMatchObject({ ok: false, failure: { kind: 'gone' } })
    expect(viaTerminal).not.toHaveBeenCalled()
  })
  describe('Vorbereitung des neuen Worktrees (worktree-management/06)', () => {
    const facts = (path: string) => ({ path, branch: 'minimap/session-7f3a', base: 'main' })

    it('kopiert und bereitet vor, mit Ausgabe, bevor claude startet; ein vorhandener Worktree nicht', async () => {
      const owner = { id: pageId(), isDestroyed: () => false } as Page
      const path = await worktreeFolder()
      const prepare = vi.fn(
        async (
          _env: string,
          _path: string,
          _wt: unknown,
          report: { phase(step: 'copying' | 'setup'): void; output(text: string): void }
        ) => {
          report.phase('copying')
          report.phase('setup')
          report.output('> npm ci\n')
          return { ok: true as const }
        }
      )
      const phases: string[] = []
      const output: string[] = []
      try {
        const dependencies = {
          ...withWorktrees(async () => facts(path)),
          worktrees: { ...noWorktrees(), rootsOf: () => [path], create: async () => facts(path), prepare }
        }
        const result = await startNewSession(
          dependencies,
          import.meta.dirname,
          { folder: '' },
          owner,
          (phase) => phases.push(phase),
          vi.fn(started),
          { kind: 'new', base: 'main', short: '7f3a' },
          (text) => output.push(text)
        )
        expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
        // Was der Agent erfährt, hier nur der Name; ein neuer Worktree ohne Zustimmung vorher.
        expect(prepare).toHaveBeenCalledWith(
          import.meta.dirname,
          path,
          { name: basename(path), branch: '', base: '' },
          expect.objectContaining({ approved: undefined })
        )
        expect(phases).toEqual(['worktree', 'copying', 'setup', 'launching', 'discovering'])
        expect(output).toEqual(['> npm ci\n'])
        releaseNewSessionsOf(owner)
        prepare.mockClear()
        await startNewSession(dependencies, import.meta.dirname, { folder: '' }, owner, () => {}, vi.fn(started), {
          kind: 'existing',
          path
        })
        expect(prepare).not.toHaveBeenCalled()
      } finally {
        releaseNewSessionsOf(owner)
        await rm(path, { recursive: true, force: true })
      }
    })

    it.each([
      [{ ok: false, step: 'setup', command: 'npm ci', exitCode: 1 }, '„npm ci“ endete mit Code 1.'],
      [{ ok: false, step: 'setup', command: 'npm ci', reason: 'timeout' }, '„npm ci“: Zeitlimit überschritten.'],
      [{ ok: false, step: 'copy', files: ['.env', 'certs/a.pem'] }, 'Nicht kopiert: .env, certs/a.pem.'],
      [
        { ok: false, step: 'copy', ignored: true },
        'Git nannte die ignorierten Dateien nicht. Aus .worktreeinclude wurde nichts kopiert.'
      ]
    ] as const)('scheitert sie (%o), startet nichts, und der Worktree bleibt', async (prepared, message) => {
      const owner = { id: pageId(), isDestroyed: () => false } as Page
      const viaTerminal = vi.fn(started)
      const result = await startNewSession(
        {
          ...withWorktrees(async () => facts('/repo.worktrees/session-7f3a')),
          worktrees: {
            ...noWorktrees(),
            create: async () => facts('/repo.worktrees/session-7f3a'),
            prepare: async () => ({ ...prepared }) as never
          }
        },
        import.meta.dirname,
        { folder: '' },
        owner,
        () => {},
        viaTerminal,
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({
        ok: false,
        failure: { kind: 'preparation-failed', message },
        worktree: '/repo.worktrees/session-7f3a'
      })
      expect(viaTerminal).not.toHaveBeenCalled()
    })
  })
})

describe('Vorbereitung nur nach Zustimmung (Spec Q34)', () => {
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? 'volle-id' : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
  const commands = ['npm ci', 'npm run gen']

  it('fragt der neue Worktree nach seinen Befehlen, endet der Start mit ihnen, und das Anhängen wartet nicht mehr', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const path = '/repo.worktrees/session-7f3a'
    const result = await startNewSession(
      {
        ...dependencies(vi.fn(), lookup),
        worktrees: {
          ...noWorktrees(),
          create: async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' }),
          prepare: async () => ({ ok: false, step: 'setup', approval: commands })
        }
      },
      import.meta.dirname,
      { folder: '' },
      owner,
      () => {},
      viaTerminal,
      { kind: 'new', base: 'main', short: '7f3a' }
    )
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci\nnpm run gen' },
      worktree: path,
      setup: commands
    })
    expect(viaTerminal).not.toHaveBeenCalled()
    // Kein offener Start hält ein anderes Fenster auf, während der Nutzer überlegt.
    const other = { id: pageId(), isDestroyed: () => false } as Page
    expect(await mayAttach('andere-session', other, import.meta.dirname)).toEqual({ attachId: undefined })
  })

  it('„Ausführen“: der vorhandene Worktree wird mit genau den zugelassenen Befehlen vorbereitet, dann startet claude', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const prepare = vi.fn<NewSessionDependencies['worktrees']['prepare']>(async () => ({ ok: true }))
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        { ...dependencies(vi.fn(), lookup), worktrees: { ...noWorktrees(), rootsOf: () => [path], prepare } },
        import.meta.dirname,
        { folder: '' },
        owner,
        () => {},
        viaTerminal,
        { kind: 'existing', path, setup: commands }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(prepare).toHaveBeenCalledExactlyOnceWith(
        import.meta.dirname,
        path,
        expect.anything(),
        expect.objectContaining({ approved: commands })
      )
      expect(viaTerminal).toHaveBeenCalledOnce()
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })
})

describe('Ort eines neuen Worktrees beim Start (worktree-management/05)', () => {
  it('meldet vor dem ersten await den eingestellten Ort, nicht den ab Werk', async () => {
    const beginStart = vi.fn(() => () => {})
    await startNewSession(
      {
        ...dependencies(vi.fn()),
        terminals: { beginStart },
        worktrees: { ...noWorktrees(), locationFolderOf: () => '/ssd/worktrees' }
      },
      '/repo',
      { folder: '' },
      { id: pageId(), isDestroyed: () => false } as Page,
      () => {},
      undefined,
      { kind: 'new', base: 'main', short: '7f3a' }
    )
    expect(beginStart).toHaveBeenCalledWith(expect.anything(), '/repo', expect.any(String), ['/ssd/worktrees'])
  })
})

describe('Was der Agent über seinen Worktree erfährt (worktree-management/07)', () => {
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? 'volle-id' : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
  const agentWorktreeOf = vi.fn(async () => ({
    name: '07-x',
    branch: 'minimap/wm/07-x',
    base: 'main',
    portBase: 41020
  }))
  const variables = {
    MINIMAP_WORKTREE: '07-x',
    MINIMAP_WORKTREE_BRANCH: 'minimap/wm/07-x',
    MINIMAP_WORKTREE_BASE: 'main',
    MINIMAP_PORT_BASE: '41020'
  }
  const prompt = 'Arbeite in {{worktree}} auf {{branch}} ab {{base}}. {{spec}}'

  function withWorktree(
    path: string,
    run: ClaudeProcess['runClaude'],
    create: NonNullable<NewSessionDependencies['worktrees']>['create'] = vi.fn()
  ): NewSessionDependencies {
    return {
      ...dependencies(run, lookup),
      worktrees: { ...noWorktrees(), rootsOf: () => [path], create, agentWorktreeOf }
    }
  }

  it('ein neuer Worktree: claude --bg im Terminal bekommt die Variablen', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        withWorktree(path, vi.fn(), async () => ({ path, branch: 'minimap/wm/07-x', base: 'main' })),
        import.meta.dirname,
        { folder: '', name: 'Im Worktree' },
        owner,
        () => {},
        viaTerminal,
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(agentWorktreeOf).toHaveBeenCalledWith(import.meta.dirname, path)
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Im Worktree'], path, undefined, variables)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('die Vorbereitung eines neuen Worktrees bekommt dieselben Angaben samt Port-Block (worktree-management/06)', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const prepare = vi.fn(async () => ({ ok: true as const }))
    try {
      const base = withWorktree(path, vi.fn(), async () => ({ path, branch: 'minimap/wm/07-x', base: 'main' }))
      const result = await startNewSession(
        { ...base, worktrees: { ...base.worktrees!, prepare } },
        import.meta.dirname,
        { folder: '' },
        owner,
        () => {},
        vi.fn(started),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(prepare).toHaveBeenCalledExactlyOnceWith(
        import.meta.dirname,
        path,
        { name: '07-x', branch: 'minimap/wm/07-x', base: 'main', portBase: 41020 },
        expect.anything()
      )
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('claude --bg ohne Terminal bekommt die Variablen, die Platzhalter sind gefüllt', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const run = vi.fn<ClaudeProcess['runClaude']>(started)
    try {
      const result = await startNewSession(
        withWorktree(path, run),
        import.meta.dirname,
        { folder: '', prompt },
        owner,
        () => {},
        undefined,
        { kind: 'existing', path }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(run).toHaveBeenCalledExactlyOnceWith(
        ['--bg', '--', 'Arbeite in 07-x auf minimap/wm/07-x ab main. {{spec}}'],
        { cwd: path, timing: 'bg', env: variables }
      )
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('auch der Weg über den Hinweis zu bypassPermissions bekommt die Variablen', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const run = vi.fn<ClaudeProcess['runClaude']>(started)
    try {
      const result = await startNewSession(
        withWorktree(path, run),
        import.meta.dirname,
        { folder: '', permissionMode: 'bypassPermissions' },
        owner,
        () => {},
        vi.fn(started),
        { kind: 'existing', path }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(run).toHaveBeenCalledWith(expect.any(Array), { cwd: path, timing: 'bg', env: variables })
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('ohne Worktree: keine Variablen, die Platzhalter werden leer', async () => {
    const owner = { id: pageId(), isDestroyed: () => false } as Page
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        dependencies(vi.fn(), lookup),
        import.meta.dirname,
        { folder: '', prompt: 'Los {{worktree}}\n{{branch}}' },
        owner,
        () => {},
        viaTerminal
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(
        ['--bg', '--', 'Los\n'],
        import.meta.dirname,
        undefined,
        undefined
      )
    } finally {
      releaseNewSessionsOf(owner)
    }
  })
})
