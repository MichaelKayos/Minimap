import { describe, expect, it } from 'vitest'
import type { WebContents } from 'electron'
import { newSessionArguments, startNewSession } from './new-session'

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

describe('Fehler beim Start einer Claude-Session', () => {
  const folder = import.meta.dirname
  const owner = {} as WebContents
  const claudeInFolderCommand = (directory: string): string => `cd ${directory} && claude`

  it('ordnet den Vertrauensfehler dem geprüften Startordner zu', async () => {
    const start = startNewSession({
      claudeInFolderCommand,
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
      failure: 'Claude Code verlangt eine Bestätigung für diesen Ordner.',
      workspaceTrustCommand: claudeInFolderCommand(folder)
    })
  })

  it('behält die Diagnose für andere Startfehler bei', async () => {
    const start = startNewSession({
      claudeInFolderCommand,
      async runClaude() {
        return { stdout: '', stderr: 'Could not start the daemon.', exitCode: 2 }
      }
    }, async () => undefined, folder, { folder: '' }, owner)

    expect(await start).toMatchObject({
      ok: false,
      failure: expect.stringContaining('Could not start the daemon.'),
      workspaceTrustCommand: undefined
    })
  })
})
