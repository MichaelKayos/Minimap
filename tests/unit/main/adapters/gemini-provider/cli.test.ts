import { describe, expect, it, vi } from 'vitest'
import {
  createGeminiCli,
  parseModelsOutput,
  stripAnsiAndSpinner,
  type GeminiCliRunOutput
} from '@src/main/adapters/gemini-provider/cli'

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

describe('gemini-provider CLI', () => {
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
    const cli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run
    })

    await expect(cli.authStatus()).resolves.toBe('signed-in')
    expect(run).toHaveBeenCalledWith('/opt/homebrew/bin/agy', ['login', '--status'], { timeoutMs: 10_000 })
  })

  it('meldet authStatus als signed-out bei Exit-Code 1', async () => {
    const cli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'Not signed in', exitCode: 1 })
    })

    await expect(cli.authStatus()).resolves.toBe('signed-out')
  })

  it('meldet authStatus als unavailable, wenn die Binary fehlt oder ENOENT auftritt', async () => {
    const missing = createGeminiCli({
      findBinary: async () => undefined
    })
    await expect(missing.authStatus()).resolves.toBe('unavailable')

    const enoent = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'ENOENT', message: 'spawn ENOENT' })
    })
    await expect(enoent.authStatus()).resolves.toBe('unavailable')
  })

  it('meldet authStatus als unknown bei unerwartetem Exit-Code oder Timeout', async () => {
    const unexpectedExit = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'boom', exitCode: 2 })
    })
    await expect(unexpectedExit.authStatus()).resolves.toBe('unknown')

    const timeout = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'ETIMEDOUT', message: 'timed out' })
    })
    await expect(timeout.authStatus()).resolves.toBe('unknown')
  })

  it('liefert geparste Modelle und fällt bei Fehlern sauber auf eine leere Liste zurück', async () => {
    const okCli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: REALISTIC_MODELS_OUTPUT, stderr: '', exitCode: 0 })
    })
    const models = await okCli.listModels()
    expect(models).toHaveLength(5)
    expect(models[0]).toEqual({ id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' })

    const failingCli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: false, code: 'EIO', message: 'broken pipe' })
    })
    await expect(failingCli.listModels()).resolves.toEqual([])

    const nonZeroCli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: '', stderr: 'not signed in', exitCode: 1 })
    })
    await expect(nonZeroCli.listModels()).resolves.toEqual([])
  })

  it('liest die getrimmte CLI-Version oder liefert undefined bei Fehlern', async () => {
    const cli = createGeminiCli({
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async () => ({ ok: true, stdout: ' 1.5.30 \n', stderr: '', exitCode: 0 })
    })
    await expect(cli.version()).resolves.toBe('1.5.30')

    const missing = createGeminiCli({ findBinary: async () => undefined })
    await expect(missing.version()).resolves.toBeUndefined()
  })
})
