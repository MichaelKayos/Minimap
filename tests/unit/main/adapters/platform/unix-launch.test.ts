import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DirectRun, LoginShell } from '@src/main/adapters/platform/unix'
import { createUnixPlatform, loginShellResult, type UnixFlavor } from '@src/main/adapters/platform/unix'
import { absolutePath } from '@src/shared/brands'
import table from '@fixtures/platform/unix-launch.json'

// Die Startregel der POSIX-Plattformen als Tabelle (testing/22), auch für eine
// zweite Implementierung: Quoting der Argumente, Shell-Argumente mit Marke und
// die Ersatz-Locale. Welche Shell und welche Locale, steht je Fall in der Tabelle.

const ok = (stdout = '') => ({ stdout, stderr: '', exitCode: 0 })
const RESOLVE = 'resolve-script'
const MARKER = /__minimap_[0-9a-f-]{36}__/

interface TerminalCase {
  name: string
  shell: string
  fallbackLocale: string
  /** `null`: `locateClaude` wurde noch nicht gefragt. */
  resolved: { kind: string; file: string; env: Record<string, string> } | null
  /** Locale-Variablen des Prozesses, falls die Login-Shell das Terminal startet. */
  processEnv?: Record<string, string>
  args: string[]
  expected: { file: string; args: string[]; env: Record<string, string>; absent?: string[] }
}

const flavorOf = (shell: string, fallbackLocale: string): UnixFlavor => ({
  id: 'linux',
  shell,
  resolveScript: RESOLVE,
  fallbackLocale,
  managedSettingsDir: '',
  desktopSessionsDirs: () => [],
  defaultProfileDirs: () => ({ userData: absolutePath('/daten'), sandboxes: absolutePath('/daten/sandboxes') })
})

/** Die Ausgabe des Auflösungsskripts, wie `parseClaudeRuntime` sie liest. */
const runtimeOutput = ({ kind, file, env }: NonNullable<TerminalCase['resolved']>): string =>
  `claude: ${kind}\n\0${file}\n\0${Object.entries(env)
    .map(([name, value]) => `${name}=${value}\0`)
    .join('')}`

afterEach(() => vi.unstubAllEnvs())

describe('Unix-Start: Quoting der Argumente über die Login-Shell', () => {
  it.each(table.quoting)('$name', async ({ args, command }) => {
    const shell = vi.fn<LoginShell>(async (script) =>
      ok(script === RESOLVE ? 'claude: alias\n\0\n\0' : 'aus der Shell')
    )
    const platform = createUnixPlatform(flavorOf('zsh', 'UTF-8'), shell, vi.fn<DirectRun>())

    await platform.runClaude(args)

    expect(shell).toHaveBeenLastCalledWith(command, undefined)
  })
})

describe('Unix-Start: das Terminal', () => {
  it.each(table.terminal as TerminalCase[])(
    '$name',
    async ({ shell, fallbackLocale, resolved, processEnv, args, expected }) => {
      for (const name of ['LANG', 'LC_ALL', 'LC_CTYPE']) vi.stubEnv(name, processEnv?.[name])
      const login = vi.fn<LoginShell>(async () => ok(resolved ? runtimeOutput(resolved) : ''))
      const platform = createUnixPlatform(flavorOf(shell, fallbackLocale), login, vi.fn<DirectRun>())
      if (resolved) await platform.locateClaude()

      const terminal = platform.claudeTerminal(args)

      // Die Marke ist bei jedem Aufruf neu; die Tabelle nennt sie `<Marke>`.
      const marker = terminal.args.join('\n').match(MARKER)?.[0]
      expect({
        file: terminal.file,
        args: terminal.args.map((arg) => (marker ? arg.replace(marker, '<Marke>') : arg))
      }).toEqual({ file: expected.file, args: expected.args })
      expect(terminal.env).toMatchObject(expected.env)
      // Die Marke als Daten ist dieselbe, die die Shell ausgibt; ohne Shell gibt es keine.
      expect(terminal.startMarker).toBe(marker ?? null)
      for (const name of expected.absent ?? []) expect(terminal.env[name]).toBeUndefined()
    }
  )
})

describe('loginShellResult', () => {
  const marker = '__minimap_m__'

  it('nur, was zwischen den Marken steht', () => {
    expect(loginShellResult(0, `rc-ausgabe${marker}ok${marker}`, `${marker}warn${marker}`, marker)).toEqual({
      stdout: 'ok',
      stderr: 'warn',
      exitCode: 0
    })
  })

  it('ohne Marken oder ohne Exit-Code ein Fehler ohne die Ausgabe der Shell', () => {
    const missing = loginShellResult(1, 'geheim', '', marker)
    expect(missing).toBeInstanceOf(Error)
    expect((missing as Error).message).not.toContain('geheim')
    expect(loginShellResult(null, `${marker}${marker}`, `${marker}${marker}`, marker)).toBeInstanceOf(Error)
  })
})

describe('Unix-Suche: was gemerkt gilt (cli-aufrufe/07)', () => {
  const missing = 'claude: none\n\0\n\0PATH=/usr/bin\0'
  const found = (file: string) => runtimeOutput({ kind: 'command', file, env: { PATH: '/usr/bin' } })

  /** Eine Shell, die der Reihe nach antwortet, dann die letzte Antwort wiederholt; `gone`: verschwundene Dateien. */
  function setup(...answers: string[]) {
    const gone = new Set<string>()
    const shell = vi.fn<LoginShell>(async () => ok(answers.length > 1 ? answers.shift() : answers[0]))
    const direct = vi.fn<DirectRun>(async () => ok('[]'))
    const exists = (file: string) => !gone.has(file)
    const platform = createUnixPlatform(flavorOf('zsh', 'UTF-8'), shell, direct, undefined, exists)
    return { platform, shell, direct, gone }
  }

  it('fragt nach einem gemerkten Fehlen neu, Aufrufer zugleich mit einem Lauf der Shell', async () => {
    const { platform, shell } = setup(missing, found('/opt/claude'))
    expect(await platform.locateClaude()).toBeUndefined()
    expect(shell).toHaveBeenCalledOnce()
    const both = await Promise.all([platform.locateClaude(), platform.locateClaude()])
    expect(both).toEqual([{ file: '/opt/claude' }, { file: '/opt/claude' }])
    expect(shell).toHaveBeenCalledTimes(2)
  })

  it('fragt neu, wenn die gemerkte Datei verschwunden ist, sonst nicht', async () => {
    const { platform, shell, gone } = setup(found('/alt/claude'), found('/neu/claude'))
    await platform.locateClaude()
    expect(await platform.locateClaude()).toEqual({ file: '/alt/claude' })
    expect(shell).toHaveBeenCalledOnce()
    gone.add('/alt/claude')
    expect(await platform.locateClaude()).toEqual({ file: '/neu/claude' })
    expect(platform.claudeTerminal([]).file).toBe('/neu/claude')
    expect(shell).toHaveBeenCalledTimes(2)
  })

  it('prüft die Freigabe nach der Programmsuche erneut', async () => {
    const { platform, shell } = setup(found('/opt/claude'))
    const mayStart = vi.fn(async () => !shell.mock.calls.length)
    const options = { deadline: Date.now() + 1000, signal: new AbortController().signal, stdin: '', mayStart }
    expect(await platform.printClaude!([], options, () => {})).toEqual({ reason: 'canceled' })
    expect(mayStart).toHaveBeenCalledOnce()
  })

  it('die Login-Shell löst nicht bei jedem Start neu auf, auch ohne Claude nicht', async () => {
    const { platform, shell } = setup(missing)
    const options = { deadline: Date.now() + 1000, signal: new AbortController().signal }
    for (let start = 0; start < 3; start++)
      expect(await platform.printClaude!([], options as never, () => {})).toEqual({ reason: 'not-installed' })
    expect(shell).toHaveBeenCalledOnce()
  })
})
