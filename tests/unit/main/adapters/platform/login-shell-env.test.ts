/**
 * Die Variablen eines Aufrufs neben einem Alias der Login-Shell (cli-aufrufe/61): Sie gelten auch dann zuletzt, wenn
 * eine Startdatei dieselbe Variable setzt. Mit echter Shell, eigenem HOME und echten Startdateien; unter Windows gibt
 * es diesen Weg nicht. zsh läuft nur, wo es installiert ist (macOS immer).
 */
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import { BASH_RESOLVE_SCRIPT, RESOLVE_SCRIPT } from '@src/main/adapters/platform/darwin-runtime'
import { afterStartupFiles } from '@src/main/adapters/platform/login-shell-env'
import { createUnixPlatform } from '@src/main/adapters/platform/unix'
import type { PreparedCall } from '@src/main/ports/agent-cli'
import type { TerminalCommand } from '@src/main/ports/claude-cli'
import { absolutePath } from '@src/shared/brands'

const secret = "nutzer $HOME 'geheim'"

describe('afterStartupFiles', () => {
  it('ohne Variablen bleibt der Befehl, wie er war', () => {
    expect(afterStartupFiles()).toEqual({ env: {}, script: '' })
    expect(afterStartupFiles({})).toEqual({ env: {}, script: '' })
  })

  it('nennt im Skript nur Namen; die Werte stehen in der Umgebung', () => {
    const { env, script } = afterStartupFiles({ X_WERT: secret, 'kein-name': 'y' })
    expect(env).toEqual({ X_WERT: secret, 'kein-name': 'y', __minimap_env_0: secret })
    expect(script).toContain('export X_WERT="$__minimap_env_0"')
    expect(script).not.toContain('geheim')
    expect(script).not.toContain('kein-name')
  })
})

const installed = (shell: string) => process.platform !== 'win32' && spawnSync(shell, ['-c', 'exit 0']).status === 0

describe.each([
  { shell: 'bash', startup: '.bash_profile', resolveScript: BASH_RESOLVE_SCRIPT },
  { shell: 'zsh', startup: '.zshrc', resolveScript: RESOLVE_SCRIPT }
])('$shell mit eigenen Startdateien', ({ shell, startup, resolveScript }) => {
  let home: string

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'minimap-alias-'))
    vi.stubEnv('HOME', home)
    vi.stubEnv('ZDOTDIR', undefined)
    // Statt `claude`: nennt die Variablen und übrige Namen von Minimap; die Prozessliste zum Aufruf darüber kommt in eine Datei.
    const fake = join(home, 'fake-claude')
    writeFileSync(
      fake,
      `#!/bin/sh
printf 'X=%s|FEST=%s|STARTDATEI=%s|ARGUMENT=%s|REST=%s|' "$X_WERT" "$FEST" "$STARTDATEI" "$1" "$(env | grep -c __minimap_env)"
ps -ww -o args= -p "$PPID" >"$HOME/prozess" 2>/dev/null
exit 0
`
    )
    chmodSync(fake, 0o755)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })

  const processLine = () => readFileSync(join(home, 'prozess'), 'utf8')

  /** Wie im Terminal, aber ohne PTY; eigene Sitzung, damit die interaktive Shell nicht das Terminal des Tests nimmt. */
  function shown({ file, args, env }: TerminalCommand): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn(file, args, { env, detached: true, stdio: ['ignore', 'pipe', 'ignore'] })
      let output = ''
      child.stdout.setEncoding('utf8').on('data', (text: string) => (output += text))
      child.on('error', reject)
      child.on('close', () => resolve(output))
    })
  }

  function cli(lines: string) {
    writeFileSync(join(home, startup), lines + '\n')
    const platform = createUnixPlatform({
      id: 'linux',
      shell,
      resolveScript,
      fallbackLocale: 'C.UTF-8',
      managedSettingsDir: '',
      desktopSessionsDirs: () => [],
      defaultProfileDirs: () => ({ userData: absolutePath('/daten'), sandboxes: absolutePath('/daten/sandboxes') })
    })
    return { platform, agent: claudeAgentCli(platform) }
  }
  const call = (environment: Record<string, string>) =>
    ({ args: ['--bg'], environment }) as Partial<PreparedCall> as PreparedCall

  const definitions = {
    Alias: () => `alias claude='${join(home, 'fake-claude')}'`,
    Funktion: () => `claude() { '${join(home, 'fake-claude')}' "$@"; }`
  }
  const clash = 'export X_WERT=shell\nexport STARTDATEI=ja'

  it.skipIf(!installed(shell)).each(['Alias', 'Funktion'] as const)(
    '%s: Der Wert des Nutzers gilt nach der Startdatei, einmal ausgeführt und im Terminal',
    async (kind) => {
      const { platform, agent } = cli(`${clash}\n${definitions[kind]()}`)
      expect(await platform.locateClaude()).toMatchObject({ file: 'claude' })
      const expected = `X=${secret}|FEST=|STARTDATEI=ja|ARGUMENT=--bg|REST=0|`

      const ran = await agent.run!(call({ X_WERT: secret }))
      expect(ran.stdout).toContain(expected)
      expect(processLine()).toContain('X_WERT')
      expect(processLine()).not.toContain('geheim')

      const terminal = agent.terminal!(call({ X_WERT: secret }))
      expect(terminal.args.join('\n')).not.toContain('geheim')
      expect((await shown(terminal)).split(terminal.startMarker!)[1]).toContain(expected)
      expect(processLine()).not.toContain('geheim')
    },
    30_000
  )

  it.skipIf(!installed(shell))(
    'ohne eigene Variablen gilt die Startdatei, und eine schreibgeschützte Variable hält den Start nicht auf',
    async () => {
      const { agent } = cli(`${clash}\nreadonly FEST=fest\nexport FEST\n${definitions.Alias()}`)
      expect((await agent.run!(call({}))).stdout).toContain('X=shell|FEST=fest|STARTDATEI=ja|')
      const ran = await agent.run!(call({ FEST: 'nutzer', X_WERT: secret }))
      expect(ran).toMatchObject({ exitCode: 0, stderr: '' })
      expect(ran.stdout).toContain(`X=${secret}|FEST=fest|`)
    },
    30_000
  )
})
