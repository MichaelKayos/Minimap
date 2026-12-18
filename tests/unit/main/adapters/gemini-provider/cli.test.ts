import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createGeminiCli,
  findAgyBinary,
  parseModelsOutput,
  stripAnsiAndSpinner,
  type GeminiCliRunOutput
} from '@src/main/adapters/gemini-provider/cli'
import type { HostPlatform } from '@src/main/ports/host-platform'

const REALISTIC_MODELS_OUTPUT = [
  '\u001b[2K\r⠋ Fetching available models...\r\u001b[2K\rgemini-4-neon-high             Gemini 4 Neon (High)',
  'gemini-4-neon-xhigh            Gemini 4 Neon (XHigh)',
  'gemini-4-hydrogen-low          Gemini 4 Hydrogen (Low)',
  'gemini-pro-orchestrator        Orchestrator (Carbon)',
  'claude-sonnet-5-5-medium       Claude Sonnet 5.5 (Medium)',
  '',
  '   ',
  'ungueltige-zeile-ohne-zweite-spalte'
].join('\n')

function fakePlatform(id: HostPlatform['id'] = 'darwin', pathValue = ''): Pick<HostPlatform, 'id' | 'shellVariables'> {
  return {
    id,
    shellVariables: vi.fn(async <Name extends string>(names: readonly Name[]) => {
      const result: Partial<Record<Name, string>> = {}
      if (names.includes('PATH' as Name) && pathValue) {
        result['PATH' as Name] = pathValue
      }
      return result
    })
  }
}

describe('gemini-provider CLI', () => {
  const tempDirs: string[] = []

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  })

  it('entfernt ANSI-Sequenzen und Spinner-Präfixe zuverlässig', () => {
    const cleaned = stripAnsiAndSpinner('\u001b[36m⠋ Lade...\r\u001b[0mFertig\nZweite Zeile')
    expect(cleaned).toBe('Fertig\nZweite Zeile')
  })

  it('parst die zweispaltige Modell-Ausgabe von agy models', () => {
    const models = parseModelsOutput(REALISTIC_MODELS_OUTPUT)
    expect(models).toEqual([
      { id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' },
      { id: 'gemini-4-neon-xhigh', label: 'Gemini 4 Neon (XHigh)' },
      { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen (Low)' },
      { id: 'gemini-pro-orchestrator', label: 'Orchestrator (Carbon)' },
      { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5 (Medium)' }
    ])
  })

  it('meldet authStatus als signed-in bei Exit-Code 0', async () => {
    const run = vi.fn(async (): Promise<GeminiCliRunOutput> => ({
      ok: true,
      stdout: 'Signed in as dev@example.com (Google OAuth).\n',
      stderr: '',
      exitCode: 0
    }))
    const cli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run
    })

    await expect(cli.authStatus()).resolves.toBe('signed-in')
    expect(run).toHaveBeenCalledWith('/opt/homebrew/bin/agy', ['login', '--status'], { timeoutMs: 10_000 })
  })

  it('meldet authStatus als signed-out bei Exit-Code 1', async () => {
    const cli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'Not signed in', exitCode: 1 })
    })

    await expect(cli.authStatus()).resolves.toBe('signed-out')
  })

  it('meldet authStatus als unavailable, wenn die Binary fehlt oder ENOENT auftritt', async () => {
    const missing = createGeminiCli(fakePlatform(), {
      findBinary: async () => undefined
    })
    await expect(missing.authStatus()).resolves.toBe('unavailable')

    const enoent = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'ENOENT', message: 'spawn ENOENT' })
    })
    await expect(enoent.authStatus()).resolves.toBe('unavailable')
  })

  it('meldet authStatus als unknown bei unerwartetem Exit-Code oder Timeout', async () => {
    const unexpectedExit = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'boom', exitCode: 2 })
    })
    await expect(unexpectedExit.authStatus()).resolves.toBe('unknown')

    const timeout = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'ETIMEDOUT', message: 'timed out' })
    })
    await expect(timeout.authStatus()).resolves.toBe('unknown')
  })

  it('liefert geparste Modelle und fällt bei Fehlern sauber auf eine leere Liste zurück', async () => {
    const okCli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: REALISTIC_MODELS_OUTPUT, stderr: '', exitCode: 0 })
    })
    const models = await okCli.listModels()
    expect(models).toHaveLength(5)
    expect(models[0]).toEqual({ id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' })

    const failingCli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'EIO', message: 'broken pipe' })
    })
    await expect(failingCli.listModels()).resolves.toEqual([])

    const nonZeroCli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'not signed in', exitCode: 1 })
    })
    await expect(nonZeroCli.listModels()).resolves.toEqual([])
  })

  it('liest die getrimmte CLI-Version oder liefert undefined bei Fehlern', async () => {
    const cli = createGeminiCli(fakePlatform(), {
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: ' 1.5.30 \n', stderr: '', exitCode: 0 })
    })
    await expect(cli.version()).resolves.toBe('1.5.30')

    const missing = createGeminiCli(fakePlatform(), { findBinary: async () => undefined })
    await expect(missing.version()).resolves.toBeUndefined()
  })

  it('findet agy unter macOS/Linux über ~/.gemini/antigravity-cli/bin und unter Windows als agy.cmd', async () => {
    const unixHome = await mkdtemp(join(tmpdir(), 'minimap-agy-unix-'))
    tempDirs.push(unixHome)
    const unixBinDir = join(unixHome, '.gemini', 'antigravity-cli', 'bin')
    await mkdir(unixBinDir, { recursive: true })
    const unixBin = join(unixBinDir, 'agy')
    await writeFile(unixBin, '#!/bin/sh\n', { mode: 0o755 })

    const foundUnix = await findAgyBinary(fakePlatform('linux', ''), unixHome)
    expect(foundUnix).toBe(unixBin)

    const winHome = await mkdtemp(join(tmpdir(), 'minimap-agy-win-'))
    tempDirs.push(winHome)
    const winBinDir = join(winHome, '.gemini', 'antigravity-cli', 'bin')
    await mkdir(winBinDir, { recursive: true })
    const winBin = join(winBinDir, 'agy.cmd')
    await writeFile(winBin, '@echo off\r\n')

    const foundWin = await findAgyBinary(fakePlatform('win32', ''), winHome)
    expect(foundWin).toBe(winBin)
  })
})
