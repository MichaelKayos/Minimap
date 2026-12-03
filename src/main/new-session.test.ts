import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WebContents } from 'electron'
import { newSessionArguments, releaseNewSessionsOf, startNewSession } from './new-session'

describe('Argumente für eine neue Claude-Session', () => {
  it('übergibt Beschriftung und mehrzeilige Nachricht als einzelne Argumente', () => {
    expect(
      newSessionArguments({
        folder: '',
        model: 'sonnet',
        name: ' -Entwurf "A" ',
        prompt: 'Erste Zeile\nZweite Zeile & %PATH%\0'
      })
    ).toEqual(['--bg', '--model=sonnet', '--name=-Entwurf "A"', '--', 'Erste Zeile\nZweite Zeile & %PATH%'])
  })

  it('grenzt einen Einwort-Prompt von einem Unterbefehl ab', () => {
    expect(newSessionArguments({ folder: '', prompt: 'update' })).toEqual(['--bg', '--', 'update '])
    expect(newSessionArguments({ folder: '' })).toEqual(['--bg'])
  })
})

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
        claudeDir: () => cwd,
        claudeInFolderCommand: () => 'claude',
        async runClaude() {
          await writeFile(join(job, 'state.json'), JSON.stringify({
            sessionId, cwd, createdAt: new Date().toISOString(), state: 'working', ...override
          }))
          return { stdout: `backgrounded · ${attachId}`, stderr: '', exitCode: 0 }
        }
      }, lookup, cwd, { folder: '' }, owner)
      expect(result).toEqual({ ok: true, sessionId })
      expect(lookup).toHaveBeenCalledTimes(cliFallback ? 1 : 0)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(root, { force: true, recursive: true })
    }
  })
})

describe('Fehler beim Start einer Claude-Session', () => {
  const folder = import.meta.dirname
  const owner = {} as WebContents
  const claudeInFolderCommand = (directory: string): string => `cd ${directory} && claude`

  it('ordnet den Vertrauensfehler dem geprüften Startordner zu', async () => {
    const start = startNewSession({
      claudeInFolderCommand,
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
      failure: {
        kind: 'workspace-trust',
        message: 'Claude Code verlangt eine Bestätigung für diesen Ordner.',
        command: claudeInFolderCommand(folder)
      }
    })
  })

  it('erkennt den unbestätigten Hinweis zu bypassPermissions und nennt den Befehl dafür', async () => {
    const start = startNewSession({
      claudeInFolderCommand,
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
        message: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.',
        command: 'claude --dangerously-skip-permissions'
      }
    })
  })

  it('behält die Diagnose für andere Startfehler bei', async () => {
    const start = startNewSession({
      claudeInFolderCommand,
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
})
