import { describe, expect, it, vi } from 'vitest'
import { createMacPlatform, type DirectRun, type LoginShell } from '@src/main/adapters/platform/darwin'
import { RESOLVE_SCRIPT } from '@src/main/adapters/platform/darwin-runtime'
import { startFilter } from '@src/shared/terminal/terminal-output'

const ok = (stdout = '') => ({ stdout, stderr: '', exitCode: 0 })
const env = 'PATH=/opt/homebrew/bin:/usr/bin\0HOME=/Users/alice\0ANTHROPIC_MODEL=opus\0'

/** Eine Login-Shell, in der `claude` die genannte Art hat. */
function loginShell(kind: string): LoginShell & ReturnType<typeof vi.fn> {
  return vi.fn(async (command: string) =>
    command === RESOLVE_SCRIPT ? ok(`claude: ${kind}\n\0/Users/alice/.local/bin/claude\n\0${env}`) : ok('aus der Shell')
  )
}

describe('macOS: claude einmal auflösen, dann direkt starten', () => {
  it('fragt den Status ohne Shell ab, sobald claude ein Programm ist', async () => {
    const shell = loginShell('command')
    const direct = vi.fn<DirectRun>(async () => ok('[]'))
    const platform = createMacPlatform(shell, direct)

    expect(await platform.locateClaude()).toEqual({ file: '/Users/alice/.local/bin/claude' })
    await platform.runClaude(['agents', '--json'])
    await platform.runClaude(['agents', '--json'], { cwd: '/Users/alice/code' })

    // Nur die eine Auflösung ging über die Shell.
    expect(shell).toHaveBeenCalledExactlyOnceWith(RESOLVE_SCRIPT)
    expect(direct).toHaveBeenCalledTimes(2)
    expect(direct).toHaveBeenLastCalledWith(
      '/Users/alice/.local/bin/claude',
      ['agents', '--json'],
      expect.objectContaining({ PATH: '/opt/homebrew/bin:/usr/bin' }),
      '/Users/alice/code'
    )
  })

  it('nennt den Installationsbefehl mit curl und bash (testing/64)', () => {
    const platform = createMacPlatform(loginShell('command'), vi.fn())
    expect(platform.claudeInstallCommand).toBe('curl -fsSL https://claude.ai/install.sh | bash')
  })

  it('startet das Terminal direkt, ohne Startdateien wegzuschneiden', async () => {
    const platform = createMacPlatform(loginShell('command'), vi.fn())
    await platform.locateClaude()

    const terminal = platform.claudeTerminal(['attach', 'abc12345'])

    expect(terminal).toMatchObject({ file: '/Users/alice/.local/bin/claude', args: ['attach', 'abc12345'] })
    expect(terminal.env).toMatchObject({ PATH: '/opt/homebrew/bin:/usr/bin', COLORTERM: 'truecolor' })
    expect(terminal.startMarker).toBeNull()
  })

  it('reicht unter macOS jede Ausgabe unverändert durch, auch die Zwischentexte eines Kaltstarts', async () => {
    const platform = createMacPlatform(loginShell('command'), vi.fn())
    await platform.locateClaude()
    const forwarded: string[] = []
    const filter = startFilter(platform.claudeTerminal(['attach', 'abc12345']).startMarker, (data) =>
      forwarded.push(data)
    )
    const chunks = ['\u001b[1t\u001b[c', 'Starting background service…\r\n', '  \u001b[2mAttaching…\u001b[0m\r\n']
    for (const chunk of chunks) filter.receive(chunk)
    expect(forwarded).toEqual(chunks)
  })

  it.each(['alias', 'function'])('bleibt bei einem %s auf dem Weg über die Login-Shell', async (kind) => {
    const shell = loginShell(kind)
    const direct = vi.fn<DirectRun>()
    const platform = createMacPlatform(shell, direct)

    expect(await platform.locateClaude()).toEqual({ file: 'claude', shell: kind })
    expect(await platform.runClaude(['agents', '--json'])).toEqual(ok('aus der Shell'))
    expect(shell).toHaveBeenLastCalledWith("claude 'agents' '--json'", undefined)
    expect(direct).not.toHaveBeenCalled()
    expect(platform.claudeTerminal(['attach', 'abc12345'])).toMatchObject({ file: 'zsh' })
  })

  it('meldet ein fehlendes claude und liest bei „Erneut prüfen“ neu', async () => {
    let kind = 'none'
    const shell = vi.fn<LoginShell>(async () =>
      ok(`claude: ${kind}\n\0${kind === 'none' ? '' : '/usr/local/bin/claude'}\n\0${env}`)
    )
    const platform = createMacPlatform(shell, vi.fn())

    expect(await platform.locateClaude()).toBeUndefined()
    kind = 'command'
    expect(await platform.locateClaude()).toEqual({ file: '/usr/local/bin/claude' })
    expect(shell).toHaveBeenCalledTimes(2)
  })

  it('startet einen gewählten Pfad mit den Variablen der Login-Shell, bis die Suche wieder automatisch ist (cli-aufrufe/07)', async () => {
    const direct = vi.fn<DirectRun>(async () => ok('[]'))
    const platform = createMacPlatform(loginShell('alias'), direct)

    expect(await platform.locateClaude('/opt/claude/bin/claude')).toEqual({ file: '/opt/claude/bin/claude' })
    await platform.runClaude(['agents', '--json'])
    expect(direct).toHaveBeenLastCalledWith(
      '/opt/claude/bin/claude',
      ['agents', '--json'],
      expect.objectContaining({ PATH: '/opt/homebrew/bin:/usr/bin' }),
      undefined
    )
    expect(platform.claudeTerminal([])).toMatchObject({ file: '/opt/claude/bin/claude' })
    expect(await platform.locateClaude()).toEqual({ file: 'claude', shell: 'alias' })
  })

  it('liest die Variablen für die Einstellungen aus derselben Auflösung', async () => {
    const shell = loginShell('command')
    const platform = createMacPlatform(shell, vi.fn())

    expect(await platform.shellVariables(['ANTHROPIC_MODEL', 'FEHLT'])).toEqual({ ANTHROPIC_MODEL: 'opus' })
    await platform.runClaude(['agents', '--json'])
    expect(shell).toHaveBeenCalledOnce()
  })
})

describe('Variablen des Worktrees für claude (worktree-management/07)', () => {
  const worktree = { MINIMAP_WORKTREE: '07-x', MINIMAP_PORT_BASE: '41020' }

  it('direkt gestartet: zu den Variablen der Login-Shell dazu', async () => {
    const direct = vi.fn<DirectRun>(async () => ok('backgrounded · e122b841'))
    const platform = createMacPlatform(loginShell('command'), direct)
    await platform.locateClaude()
    await platform.runClaude(['--bg'], { cwd: '/w', env: worktree })
    expect(direct).toHaveBeenLastCalledWith(
      '/Users/alice/.local/bin/claude',
      ['--bg'],
      expect.objectContaining({ PATH: '/opt/homebrew/bin:/usr/bin', ...worktree }),
      '/w'
    )
  })

  it('über die Login-Shell: die Shell bekommt sie mit', async () => {
    const shell = loginShell('alias')
    const platform = createMacPlatform(shell, vi.fn())
    await platform.locateClaude()
    await platform.runClaude(['--bg'], { cwd: '/w', env: worktree })
    expect(shell).toHaveBeenLastCalledWith("claude '--bg'", expect.objectContaining({ cwd: '/w', env: worktree }))
  })
})
