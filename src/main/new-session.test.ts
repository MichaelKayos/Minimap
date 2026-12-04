import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WebContents } from 'electron'
import { useLanguage } from './messages'
import { liveJobAttachId, mayAttach, releaseNewSessionsOf, startNewSession } from './new-session'

/** Wie auf dem System, auf dem der Test läuft. */
const host: 'win32' | 'darwin' = process.platform === 'win32' ? 'win32' : 'darwin'

describe.skipIf(process.platform !== 'win32')('Identifikation einer neuen Windows-Session', () => {
  const attachId = 'c0ffee12'
  const sessionId = `${attachId}-aaaa-4bbb-8ccc-123456789012`

  it.each([
    { test: 'verwendet den bestätigten Job', override: {}, cliFallback: false },
    { test: 'fragt bei einem älteren Job neu ab', override: { createdAt: '2021-01-01' }, cliFallback: true },
    { test: 'fragt bei einem Job in einem anderen Ordner neu ab', override: { cwd: 'C:\\anderes-projekt' }, cliFallback: true },
    { test: 'fragt bei einer abweichenden ID neu ab', override: { sessionId: '00000000-0000-4000-8000-000000000001' }, cliFallback: true },
    { test: 'fragt bei einem beendeten Job neu ab', override: { state: 'stopped' }, cliFallback: true }
  ])('$test', async ({ override, cliFallback }) => {
    const root = await mkdtemp(join(tmpdir(), 'minimap-new-session-'))
    const owner = { isDestroyed: () => false } as WebContents
    const lookup = vi.fn(async () => sessionId)
    try {
      const cwd = await realpath(root)
      const job = join(cwd, 'jobs', attachId)
      await mkdir(job, { recursive: true })
      const result = await startNewSession({
        id: host,
        claudeDir: () => cwd,
        async runClaude() {
          await writeFile(join(job, 'state.json'), JSON.stringify({
            sessionId, cwd, createdAt: new Date().toISOString(), state: 'working', ...override
          }))
          return { stdout: `backgrounded · ${attachId}`, stderr: '', exitCode: 0 }
        }
      }, lookup, cwd, { folder: '' }, owner)
      expect(result).toEqual({ ok: true, sessionId })
      expect(lookup).toHaveBeenCalledTimes(cliFallback ? 1 : 0)
      // Das Fenster hängt sie mit der kurzen ID aus dem Start an, ein anderes nicht.
      expect(await mayAttach(sessionId, { isDestroyed: () => false } as WebContents)).toBe(false)
      expect(await mayAttach(sessionId, owner)).toEqual({ attachId })
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  })
})

describe('Fehler beim Start einer Claude-Session', () => {
  const folder = import.meta.dirname
  const owner = {} as WebContents

  it('erkennt den Vertrauensfehler, den ein Terminal in der App lösen kann', async () => {
    const start = startNewSession({
      id: host,
      claudeDir: () => folder,
      async runClaude() {
        return {
          stdout: '',
          stderr: '\u001b[31mWorkspace not trusted. Run `claude` once and accept the trust prompt.\u001b[0m\r\n',
          exitCode: 1
        }
      }
    }, async () => undefined, folder, { folder: '' }, owner)

    expect(await start).toMatchObject({
      ok: false,
      failure: { kind: 'workspace-trust', message: 'Claude Code verlangt eine Bestätigung für diesen Ordner.' }
    })
  })

  it('erkennt den unbestätigten Hinweis zu bypassPermissions', async () => {
    const start = startNewSession({
      id: host,
      claudeDir: () => folder,
      async runClaude() {
        return {
          stdout: '',
          stderr: '--bg with bypassPermissions requires accepting the disclaimer first. ' +
            'Run `claude --dangerously-skip-permissions` once interactively.\r\n',
          exitCode: 1
        }
      }
    }, async () => undefined, folder, { folder: '' }, owner)

    expect(await start).toMatchObject({
      ok: false,
      failure: {
        kind: 'bypass-disclaimer',
        message: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.'
      }
    })
  })

  it('behält die Diagnose für andere Startfehler bei', async () => {
    const start = startNewSession({
      id: host,
      claudeDir: () => folder,
      async runClaude() {
        return { stdout: '', stderr: 'Could not start the daemon.', exitCode: 2 }
      }
    }, async () => undefined, folder, { folder: '' }, owner)

    expect(await start).toMatchObject({
      ok: false,
      failure: { kind: 'cli-failed', message: expect.stringContaining('Could not start the daemon.') }
    })
  })

  it('meldet auf Englisch, wenn die App Englisch spricht, und hängt die Ausgabe von claude roh an', async () => {
    useLanguage('en')
    try {
      const run = (stderr: string) => startNewSession({
        id: host,
        claudeDir: () => folder,
        async runClaude() {
          return { stdout: '', stderr, exitCode: 1 }
        }
      }, async () => undefined, folder, { folder: '' }, owner)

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
      expect(await startNewSession({ id: host, claudeDir: () => folder, runClaude: vi.fn() }, async () => undefined, folder,
        { folder: '' }, owner, () => {}, viaTerminal)).toMatchObject({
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
  const platform = {
    id: host,
    claudeDir: () => folder,
    runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  }

  it('liest die ID auch hinter dem Fenstertitel und ohne Zeilenanfang', async () => {
    const owner = { isDestroyed: () => false } as WebContents
    const lookup = vi.fn(async (attachId: string) => attachId === 'e122b841' ? 'volle-id' : undefined)
    const viaTerminal = vi.fn(async () => ({
      // Rückfrage, Titel mit Pfad samt „\“, Schreibmarke statt Zeilenumbruch.
      stdout: 'Yes, I trust this folder\x1b[2J\x1b]0;C:\\Users\\x\\claude.exe\x07\x1b[3;1Hbackgrounded · e122b841 · Entwurf',
      stderr: '',
      exitCode: 0
    }))
    try {
      const result = await startNewSession(platform, lookup, folder, { folder: '', name: 'Entwurf' }, owner, () => {}, viaTerminal)
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Entwurf'], folder)
      expect(platform.runClaude).not.toHaveBeenCalled()
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('bietet nach einem Abbruch im Terminal die Bestätigung wieder an', async () => {
    const viaTerminal = vi.fn(async () => ({ stdout: '❯ No, exit', stderr: '', exitCode: 1 }))
    const result = await startNewSession(platform, async () => undefined, folder, { folder: '' }, {} as WebContents, () => {}, viaTerminal)
    expect(result).toMatchObject({
      ok: false,
      failure: { kind: 'ended-in-terminal', message: expect.stringContaining('ohne neue Session aufgehört') }
    })
  })
})

describe('liveJobAttachId', () => {
  const sessionId = '7be53172-d72c-4dd8-82d2-b5d0a6ad760c'

  it('nennt die kurze ID eines laufenden Jobs dieser Session, sonst nichts', async () => {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-job-')))
    try {
      const job = join(root, 'jobs', '7be53172')
      await mkdir(job, { recursive: true })
      const write = (state: object) => writeFile(join(job, 'state.json'), JSON.stringify({ sessionId, ...state }))

      await write({ state: 'idle' })
      expect(await liveJobAttachId(root, sessionId)).toBe('7be53172')
      await write({ state: 'stopped' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      await write({ state: 'idle', sessionId: '7be53172-0000-4000-8000-000000000000' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      expect(await liveJobAttachId(root, 'ffffffff-d72c-4dd8-82d2-b5d0a6ad760c')).toBeUndefined()
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })
})
