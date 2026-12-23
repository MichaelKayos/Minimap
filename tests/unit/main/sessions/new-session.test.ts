import { jsonProviderRules } from '@src/main/adapters/app-data/provider-profile'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { useLanguage } from '@src/shared/i18n/current'
import { startNewSession } from '@src/main/sessions/new-session'
import { sid } from '@tests/fakes/session-id'
import { dependencies, folder, mayAttach, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { createProviderPolicy } from '@src/main/providers'
import { fakePage } from '@tests/fakes/connection'
import { byArgs } from '@tests/fakes/cli-calls'

it('sperrt Schnellstart und Vorlage vor Worktree, Vorbereitung oder Prozess', async () => {
  const terminalAllowed = createProviderPolicy(
    jsonProviderRules({ readChecked: () => ({ ok: true, value: { '/a': { trusted: false } } }) }),
    'posix',
    'test'
  ).terminal
  const launch = vi.fn()
  const viaTerminal = vi.fn()
  const base = dependencies(launch, async () => sid('test'))
  const create = vi.spyOn(base.worktrees, 'create')
  const prepare = vi.spyOn(base.worktrees, 'prepare')
  for (const input of [{ folder: '' }, { folder: '', prompt: 'Vorlage', profile: 'full' as const }]) {
    const result = await startNewSession(
      { ...base, terminalAllowed },
      absolutePath('/a'),
      input,
      fakePage(pageId()),
      undefined,
      byArgs(viaTerminal),
      { kind: 'new', base: 'main', short: 'a' }
    )
    expect(result).toMatchObject({ ok: false, failure: { kind: 'invalid-input' } })
  }
  for (const action of [create, prepare, launch, viaTerminal]) expect(action).not.toHaveBeenCalled()
})

describe('Identifikation einer neuen Windows-Session', () => {
  skipAllIf(
    process.platform !== 'win32',
    'nur unter Windows: Nur dort erkennt der Start die Session am Zustand ihres Jobs'
  )
  const attachId = 'c0ffee12'
  const sessionId = sid(`${attachId}-aaaa-4bbb-8ccc-123456789012`)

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
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const lookup = vi.fn(async () => sessionId)
    try {
      const cwd = absolutePath(await realpath(root))
      const job = join(cwd, 'jobs', attachId)
      await mkdir(job, { recursive: true })
      const result = await startNewSession(
        dependencies(
          async () => {
            await writeFile(
              join(job, 'state.json'),
              JSON.stringify({ sessionId, cwd, createdAt: new Date().toISOString(), state: 'working', ...override })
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
      expect(await mayAttach(sessionId, { ...fakePage(pageId()), isClosed: () => false } as Page)).toBe(false)
      expect(await mayAttach(sessionId, owner)).toEqual({ attachId })
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  })
})

describe('Warten auf offene Starts (sessions/46)', () => {
  const environmentA = folder
  /** Eine Geschwisterumgebung: Keine enthält die andere. */
  const environmentB = join(import.meta.dirname, '..', 'ipc')
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  const page = (): Page => ({ ...fakePage(pageId()), isClosed: () => false }) as Page

  /** Ein Start, der im Start-Terminal auf den Nutzer wartet, bis `finish` ihn beendet. */
  function openStart(owner: Page, environment: AbsolutePath): { finish: () => void; result: Promise<unknown> } {
    let finish = (): void => {}
    const waiting = new Promise<void>((resolve) => (finish = resolve))
    const result = startNewSession(
      dependencies(runClaude, async () => sid('neue-session')),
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

  it('prüft eine verwaltete Startfreigabe nach der Ordnerwahl direkt vor dem CLI-Aufruf', async () => {
    const owner = page()
    const cli = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
    const deps = { ...dependencies(cli), canLaunch: vi.fn(async () => false) }
    expect(await startNewSession(deps, environmentA, { folder: '' }, owner)).toMatchObject({
      ok: false,
      failure: { kind: 'gone' }
    })
    expect(deps.canLaunch).toHaveBeenCalledOnce()
    expect(cli).not.toHaveBeenCalled()
    releaseNewSessionsOf(owner)
  })
  it('ein Start in Fenster A hält das Anhängen in Fenster B einer anderen Umgebung nicht auf', async () => {
    const a = page()
    const b = page()
    const start = openStart(a, environmentA)
    try {
      expect(await answerOrWait(mayAttach(sid('andere-session'), b, environmentB))).toEqual({ attachId: undefined })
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
      const attached = mayAttach(sid('neue-session'), b, environmentA)
      expect(await answerOrWait(attached)).toBe('wartet')
      start.finish()
      // Danach gehört die Session Fenster A: B darf sie nicht anhängen.
      expect(await attached).toBe(false)
      expect(await mayAttach(sid('neue-session'), a, environmentA)).toEqual({ attachId: 'e122b841' })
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
      expect(await answerOrWait(mayAttach(sid('andere-session'), page(), askingEnvironment))).toBe('wartet')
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
      expect(await answerOrWait(mayAttach(sid('andere-session'), page()))).toBe('wartet')
    } finally {
      start.finish()
      await start.result
      releaseNewSessionsOf(a)
    }
  })
})

describe('Fehler beim Start einer Claude-Session', () => {
  const owner = fakePage(pageId())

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
        await startNewSession(dependencies(vi.fn()), folder, { folder: '' }, owner, () => {}, byArgs(viaTerminal))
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
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))

  it('liest die ID auch hinter dem Fenstertitel und ohne Zeilenanfang', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const lookup = vi.fn(async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined))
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
        byArgs(viaTerminal)
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Entwurf'], folder, undefined, undefined)
      expect(runClaude).not.toHaveBeenCalled()
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('zwei Objekte mit derselben id sind ein Fenster (architecture/40)', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const same = { ...owner }
    const viaTerminal = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    try {
      const result = await startNewSession(
        dependencies(runClaude, async () => sid('gleiche-id')),
        folder,
        { folder: '' },
        owner,
        () => {},
        byArgs(viaTerminal)
      )
      expect(result).toEqual({ ok: true, sessionId: 'gleiche-id' })
      expect(await mayAttach(sid('gleiche-id'), { ...fakePage(pageId()), isClosed: () => false } as Page)).toBe(false)
      expect(await mayAttach(sid('gleiche-id'), same)).toEqual({ attachId: 'e122b841' })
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
      fakePage(pageId()),
      () => {},
      byArgs(viaTerminal)
    )
    expect(result).toMatchObject({
      ok: false,
      failure: { kind: 'ended-in-terminal', message: expect.stringContaining('ohne neue Session aufgehört') }
    })
  })
})

describe('Start mit bypassPermissions: den Hinweis im Terminal bestätigen', () => {
  const input = { folder: '', profile: 'full' } as const
  const bgArgs = ['--bg', '--permission-mode=bypassPermissions']
  const disclaimer = {
    stdout: '',
    stderr:
      '--bg with bypassPermissions requires accepting the disclaimer first. Run `claude --dangerously-skip-permissions` once interactively.',
    exitCode: 1
  }
  const backgrounded = { stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }

  /** Ein leerer Ordner für die Daten von Claude Code und ein Ordner zum Starten. */
  async function withFolders(test: (claudeDir: string, cwd: AbsolutePath) => Promise<void>): Promise<void> {
    const root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-bypass-'))))
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    try {
      await test(root, root)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  }

  const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)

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
        { ...fakePage(pageId()), isClosed: () => false } as Page,
        () => {},
        byArgs(viaTerminal)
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
        fakePage(pageId()),
        () => {},
        byArgs(viaTerminal)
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
        { ...fakePage(pageId()), isClosed: () => false } as Page,
        () => {},
        byArgs(viaTerminal)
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
        { ...fakePage(pageId()), isClosed: () => false } as Page,
        () => {},
        byArgs(viaTerminal)
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(bgArgs, cwd, undefined, undefined)
    }))
})
