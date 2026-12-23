import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { BASH_RESOLVE_SCRIPT, parseClaudeRuntime, RESOLVE_SCRIPT } from '@src/main/adapters/platform/darwin-runtime'
import { createLinuxPlatform, linuxFlavor, linuxShellFor } from '@src/main/adapters/platform/linux'
import { createUnixPlatform, type DirectRun, type LoginShell } from '@src/main/adapters/platform/unix'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const ok = (stdout = '') => ({ stdout, stderr: '', exitCode: 0 })

it('meldet den belegten Ausfall vor Start der Login-Shell als Ablehnung', async () => {
  const platform = createUnixPlatform({
    ...linuxFlavor('/bin/bash'),
    shell: join(import.meta.dirname, 'fehlt', 'bash')
  })
  const result = await claudeCli(cliCallsOn(platform)).startInBackground({ folder: '' }, import.meta.dirname)
  expect(result).toMatchObject({ ok: false, failure: { kind: 'not-started' } })
})

/** Login-Shell und erwartete Wahl, auch für eine zweite Implementierung (testing/12). */
interface ShellCase {
  name: string
  shell: string | null
  expected: { shell: string; script: 'zsh' | 'bash' }
}

/** `zsh`: das Skript von macOS (`whence`), `bash`: das für bash. */
const SCRIPTS = { zsh: RESOLVE_SCRIPT, bash: BASH_RESOLVE_SCRIPT }
const shellCases = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../../../fixtures/platform', 'linux-shell.json'), 'utf8')
) as ShellCase[]

describe('Linux: welche Shell die App fragt', () => {
  it.each(shellCases)('$name', ({ shell, expected }) => {
    expect(linuxShellFor(shell ?? undefined)).toEqual({
      shell: expected.shell,
      resolveScript: SCRIPTS[expected.script]
    })
  })

  it('sucht die Einstellungen der Firma unter /etc/claude-code', () => {
    const flavor = linuxFlavor('/bin/bash')
    expect(flavor.id).toBe('linux')
    expect(flavor.managedSettingsDir).toBe('/etc/claude-code')
    expect(flavor.fallbackLocale).toBe('C.UTF-8')
  })
})

describe('Linux: das Skript für bash', () => {
  skipAllIf(process.platform !== 'linux', 'nur unter Linux: führt das Skript in der bash des Systems aus')
  // Ein Ordner mit einem ausführbaren `claude`, der im PATH steht.
  const bin = mkdtempSync(join(tmpdir(), 'minimap-linux-'))
  writeFileSync(join(bin, 'claude'), '#!/bin/sh\n', { mode: 0o755 })
  afterAll(() => rmSync(bin, { recursive: true, force: true }))

  /** Führt das Skript in einer bash ohne Startdateien aus. */
  function resolveWith(setup: string): ReturnType<typeof parseClaudeRuntime> {
    const output = execFileSync('bash', ['--noprofile', '--norc', '-c', `${setup}\n${BASH_RESOLVE_SCRIPT}`], {
      encoding: 'utf8',
      env: { PATH: `${bin}:/usr/bin:/bin`, MINIMAP_TEST: 'ja' }
    })
    return parseClaudeRuntime(output)
  }

  it('findet ein Programm und die exportierten Variablen', () => {
    const found = resolveWith('')
    expect(found).toMatchObject({ kind: 'direct', file: join(bin, 'claude') })
    expect(found.env['MINIMAP_TEST']).toBe('ja')
    expect(found.env['_']).toBeUndefined()
  })

  it('erkennt eine Funktion als Fall für die Shell', () => {
    expect(resolveWith('claude() { :; }')).toMatchObject({ kind: 'shell', reason: 'function' })
  })

  it('meldet ein fehlendes claude', () => {
    expect(resolveWith('PATH=/usr/bin:/bin').kind).toBe('missing')
  })
})

describe('Linux: claude einmal auflösen, dann direkt starten', () => {
  it('startet claude direkt, sobald es ein Programm ist', async () => {
    const shell = vi.fn<LoginShell>(async (command) =>
      command === BASH_RESOLVE_SCRIPT
        ? ok('claude: command\0/home/alice/.local/bin/claude\n\0PATH=/usr/bin\0')
        : ok('aus der Shell')
    )
    const direct = vi.fn<DirectRun>(async () => ok('[]'))
    const platform = createLinuxPlatform(shell, direct, '/bin/bash')

    expect(platform.id).toBe('linux')
    expect(await platform.locateClaude()).toEqual({ file: '/home/alice/.local/bin/claude' })
    await platform.runClaude(['agents', '--json'])
    expect(direct).toHaveBeenCalledWith(
      '/home/alice/.local/bin/claude',
      ['agents', '--json'],
      { PATH: '/usr/bin' },
      undefined
    )
    expect(platform.claudeTerminal(['attach', 'abc'])).toMatchObject({
      file: '/home/alice/.local/bin/claude',
      args: ['attach', 'abc'],
      env: { PATH: '/usr/bin', COLORTERM: 'truecolor', LC_CTYPE: 'C.UTF-8' }
    })
  })

  it('nennt den Installationsbefehl mit curl und bash (testing/64)', () => {
    const platform = createLinuxPlatform(vi.fn<LoginShell>(), vi.fn<DirectRun>(), '/bin/bash')
    expect(platform.claudeInstallCommand).toBe('curl -fsSL https://claude.ai/install.sh | bash')
  })

  it('startet ein Terminal über die Login-Shell, solange claude nicht aufgelöst ist', () => {
    const platform = createLinuxPlatform(vi.fn<LoginShell>(), vi.fn<DirectRun>(), '/usr/bin/zsh')
    expect(platform.claudeTerminal(['attach', 'abc']).file).toBe('/usr/bin/zsh')
  })
})
