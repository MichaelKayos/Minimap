import { execFile } from 'node:child_process'
import { copyFile, link, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { promisify } from 'node:util'
import { spawn } from 'node-pty'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { collectTimings, type TimedOperation } from '@src/shared/util/timing'
import { startFilter } from '@src/shared/terminal/terminal-output'
import type { GitRun } from '@src/main/ports/git-cli'
import { parseCheckoutStatus } from '@src/shared/git/checkout-status'
import { gitVersionSuffices } from '@src/shared/git/git-version'
import {
  ClaudeNotStarted,
  CommandTimedOut,
  createWindowsPlatform,
  gitFailure,
  readableWorkerFailure,
  runGitInWorker,
  unlessCancelled,
  windowsPlatform
} from '@src/main/adapters/platform/win32'
import { claudeEnvironment } from '@src/main/adapters/platform/win32-launch'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Umgebung hinein, Umgebung für claude heraus, auch für eine zweite Implementierung (testing/12). */
interface EnvironmentCase {
  name: string
  input: Record<string, string>
  expected: Record<string, string>
}

const environmentCases = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../../../fixtures/platform', 'claude-environment.json'), 'utf8')
) as EnvironmentCase[]

describe('Umgebung für claude unter Windows', () => {
  it.each(environmentCases)('$name', ({ input, expected }) => {
    expect(claudeEnvironment(input)).toEqual(expected)
  })
})

describe('claude unter Windows einmal suchen (A7)', () => {
  const found = { found: 'C:\\bin\\claude.exe', file: 'C:\\bin\\claude.exe', prefixArgs: [] }
  const ok = { stdout: '', stderr: '', exitCode: 0 }

  function platformWith(present = new Set([found.file])) {
    const deps = {
      find: vi.fn(() => (present.has(found.file) ? found : undefined)),
      exists: vi.fn((file: string) => present.has(file)),
      run: vi.fn(async (file: string) => {
        if (!present.has(file)) throw new ClaudeNotStarted('spawn ENOENT')
        return ok
      }),
      findGit: vi.fn(() => undefined),
      runGit: vi.fn(async () => ok)
    }
    return { deps, present, platform: createWindowsPlatform(deps) }
  }

  it.each(['nicht gefunden', 'Start verweigert', 'Zeitlimit'])(
    'unterscheidet vor dem Hintergrundstart eine sichere Ablehnung vom unklaren Ausgang (%s)',
    async (scenario) => {
      const { deps, platform } = platformWith()
      if (scenario === 'nicht gefunden') deps.find.mockReturnValueOnce(undefined)
      if (scenario === 'Start verweigert') deps.run.mockRejectedValueOnce(new ClaudeNotStarted('EACCES'))
      if (scenario === 'Zeitlimit') deps.run.mockRejectedValueOnce(new CommandTimedOut('Timeout'))
      const result = await claudeCli(cliCallsOn(platform)).startInBackground({ folder: '' }, 'C:\\repo')
      expect(result).toMatchObject({
        ok: false,
        failure: { kind: scenario === 'Zeitlimit' ? 'unexpected' : 'not-started' }
      })
      expect(deps.run).toHaveBeenCalledTimes(scenario === 'nicht gefunden' ? 0 : 1)
    }
  )

  it('sucht bei zehn Aufrufen einmal', async () => {
    const { deps, platform } = platformWith()
    for (let i = 0; i < 10; i++) await platform.runClaude(['agents', '--json'])
    expect(deps.find).toHaveBeenCalledTimes(1)
    expect(deps.run).toHaveBeenCalledTimes(10)
    expect(deps.exists).not.toHaveBeenCalled()
  })

  it('sucht nach „nicht gefunden“ einmal neu und wiederholt den Aufruf', async () => {
    const { deps, present, platform } = platformWith()
    await platform.runClaude(['agents'])
    // Aktualisiert: Die alte Datei ist weg, eine neue liegt woanders.
    const moved = { found: 'D:\\neu\\claude.exe', file: 'D:\\neu\\claude.exe', prefixArgs: [] }
    present.clear()
    present.add(moved.file)
    deps.find.mockImplementation(() => moved)
    await expect(platform.runClaude(['agents'])).resolves.toEqual(ok)
    expect(deps.find).toHaveBeenCalledTimes(2)
    expect(deps.run).toHaveBeenLastCalledWith(moved.file, ['agents'], undefined, undefined)
    await platform.runClaude(['agents'])
    expect(deps.find).toHaveBeenCalledTimes(2)
  })

  it('reicht die Variablen des Worktrees an den Aufruf, nur wenn es welche gibt (worktree-management/07)', async () => {
    const { deps, platform } = platformWith()
    await platform.runClaude(['--bg'], { cwd: 'C:\\w', timing: 'bg', env: { MINIMAP_WORKTREE: '07-x' } })
    expect(deps.run).toHaveBeenLastCalledWith(found.file, ['--bg'], 'C:\\w', 'bg', { MINIMAP_WORKTREE: '07-x' })
    await platform.runClaude(['agents'])
    expect(deps.run).toHaveBeenLastCalledWith(found.file, ['agents'], undefined, undefined)
  })

  it('startet nach einer Zeitüberschreitung nicht noch einmal, auch wenn die Datei inzwischen fehlt (Nachlauf 02)', async () => {
    const { deps, present, platform } = platformWith()
    // `claude` lief schon (etwa `claude --bg`), dann wurde es während des Laufs aktualisiert.
    deps.run.mockImplementationOnce(async () => {
      present.clear()
      throw new Error('Zeitüberschreitung')
    })
    await expect(platform.runClaude(['--bg'])).rejects.toThrow('Zeitüberschreitung')
    expect(deps.run).toHaveBeenCalledTimes(1)
  })

  it('sucht bei einem anderen Fehler nicht neu', async () => {
    const { deps, platform } = platformWith()
    deps.run.mockRejectedValueOnce(new Error('Zeitüberschreitung'))
    await expect(platform.runClaude(['agents'])).rejects.toThrow('Zeitüberschreitung')
    expect(deps.find).toHaveBeenCalledTimes(1)
  })

  it('sucht bei locateClaude nur mit fresh neu: Start der App und „Erneut prüfen“', async () => {
    const { deps, platform } = platformWith()
    await platform.locateClaude({ fresh: true })
    await platform.locateClaude({ fresh: true })
    await platform.locateClaude()
    await platform.runClaude(['agents'])
    expect(deps.find).toHaveBeenCalledTimes(2)
  })

  it('startet ein gewähltes Programm statt des gefundenen und merkt es sich nicht (cli-aufrufe/48)', async () => {
    const chosen = { found: 'D:\\tools\\claude.cmd', file: 'D:\\node\\node.exe', prefixArgs: ['D:\\tools\\cli.js'] }
    const { deps } = platformWith(new Set([found.file, chosen.file]))
    const launchOf = vi.fn((file: string) => (file === chosen.found ? chosen : undefined))
    const platform = createWindowsPlatform({ ...deps, launchOf })
    await platform.runClaude(['agents'], { program: chosen.found })
    expect(platform.claudeTerminal(['attach'], chosen.found)).toMatchObject({
      file: chosen.file,
      args: [...chosen.prefixArgs, 'attach']
    })
    expect(deps.run).toHaveBeenLastCalledWith(chosen.file, [...chosen.prefixArgs, 'agents'], undefined, undefined)
    expect(deps.find).not.toHaveBeenCalled()
    expect(await platform.locateClaude()).toEqual({ file: found.file })
    await platform.runClaude(['agents'])
    expect(deps.run).toHaveBeenLastCalledWith(found.file, ['agents'], undefined, undefined)
  })

  it('startet für ein fehlendes gewähltes Programm kein anderes (cli-aufrufe/48)', async () => {
    const { deps } = platformWith()
    const platform = createWindowsPlatform({ ...deps, launchOf: () => undefined })
    const program = 'D:\\weg\\claude.exe'
    await expect(platform.runClaude(['agents'], { program })).rejects.toThrow()
    expect(() => platform.claudeTerminal([], program)).toThrow()
    const options = { program, stdin: '', deadline: Date.now() + 1000, signal: new AbortController().signal }
    expect(await platform.printClaude?.(['-p'], options, () => {})).toEqual({ reason: 'not-installed' })
    expect(deps.run).not.toHaveBeenCalled()
    expect(deps.find).not.toHaveBeenCalled()
  })

  it('nennt den Installationsbefehl für PowerShell (testing/64)', () => {
    expect(platformWith().platform.claudeInstallCommand).toBe('irm https://claude.ai/install.ps1 | iex')
  })

  it('prüft vor einem Terminal, ob das Gemerkte noch da ist', () => {
    const { deps, present, platform } = platformWith()
    platform.claudeTerminal(['attach', 'a'])
    present.clear()
    expect(() => platform.claudeTerminal(['attach', 'a'])).toThrow()
    expect(deps.find).toHaveBeenCalledTimes(2)
  })
})

describe('Windows-Plattform', () => {
  const skipped = skipAllIf(process.platform !== 'win32', 'nur unter Windows: startet eine echte EXE')
  let root: string
  let executable: string
  let project: string

  beforeAll(async () => {
    if (skipped) return
    root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-win-')))
    const bin = join(root, 'Test Programme')
    project = join(root, 'Ordner mit Umlaut ä')
    await Promise.all([mkdir(bin), mkdir(project)])
    // Der Testprozess steht an der Stelle der nativen CLI und gibt die Argumente aus.
    executable = join(bin, 'claude.exe')
    await link(process.execPath, executable).catch(() => copyFile(process.execPath, executable))
    // Den ersten Start einer neuen EXE prüft Windows erst; allein dauert er rund
    // 2 Sekunden, jeder weitere 0,1. Das gehört zum Aufbau, nicht zu einem Test.
    // Direkt gestartet: `PATH` zeigt erst ab `beforeEach` auf die Test-EXE.
    await promisify(execFile)(executable, ['-e', '0'])
  }, 30_000)

  beforeEach(() => {
    vi.stubEnv('PATH', ['relativer-ordner', `"${join(root, 'Test Programme')}"`, process.env['PATH']].join(delimiter))
  })

  afterEach(() => vi.unstubAllEnvs())
  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true })
  })

  it('findet die EXE und übergibt Argumente unverändert im gewählten Ordner', async () => {
    expect(await windowsPlatform.locateClaude()).toEqual({ file: executable })
    const args = ['--name=-Entwurf "A"', 'Zeile 1\nZeile 2 & %PATH% \\']
    const script = 'console.log(JSON.stringify({cwd: process.cwd(), args: process.argv.slice(1)}))'
    const result = await windowsPlatform.runClaude(['-e', script, '--', ...args], { cwd: project })
    expect(result.exitCode).toBe(0)
    expect(result.stderr).toBe('')
    expect(JSON.parse(result.stdout)).toEqual({ cwd: project, args })
  })

  it('gibt Terminal und Aufrufen über Pipes dieselbe Umgebung mit TERM', async () => {
    vi.stubEnv('TERM', '')
    vi.stubEnv('COLORTERM', '')
    expect(windowsPlatform.claudeTerminal(['attach', 'abc']).env).toMatchObject({
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor'
    })
    const script = 'console.log(JSON.stringify([process.env.TERM, process.env.COLORTERM]))'
    const result = await windowsPlatform.runClaude(['-e', script])
    expect(JSON.parse(result.stdout)).toEqual(['xterm-256color', 'truecolor'])
  })

  it('gibt Codex und agy die Umgebung der App; nur im Terminal mit dessen Kennung (cli-aufrufe/52)', async () => {
    vi.stubEnv('TERM', 'fremd')
    vi.stubEnv('FORCE_HYPERLINK', undefined)
    expect(await windowsPlatform.agentEnvironment(false)).toEqual({ ...process.env })
    expect(await windowsPlatform.agentEnvironment(true)).toEqual(windowsPlatform.claudeTerminal([]).env)
  })

  it('liefert den Exit-Code und stderr des CLI-Prozesses', async () => {
    const script = 'console.error("Beispielfehler"); process.exitCode = 7'
    const result = await windowsPlatform.runClaude(['-e', script])
    expect(result).toEqual({
      stdout: '',
      stderr: expect.stringContaining('Beispielfehler'),
      exitCode: 7
    })
  })

  it('übergibt stdin im Print-Worker und lässt geerbte Zugangsdaten weg', async () => {
    expect(await windowsPlatform.locateClaude()).toEqual({ file: executable })
    vi.stubEnv('ANTHROPIC_API_KEY', 'ersatz')
    const script =
      "process.stdin.on('data', (text) => process.stdout.write(text)); if (process.env.ANTHROPIC_API_KEY) process.exitCode = 1"
    let output = ''
    const result = await windowsPlatform.printClaude?.(
      ['-e', script],
      { cwd: project, stdin: 'Grüße', deadline: Date.now() + 10_000, signal: new AbortController().signal },
      (text) => (output += text)
    )
    expect(result).toEqual({ exitCode: 0, stderr: '' })
    expect(output).toBe('Grüße')
  })

  it('misst Windows-Prozessstart, erste Ausgabe und Prozessende im Worker', async () => {
    const timings: TimedOperation[] = []
    // Die Test-EXE ist Node und behandelt „agents“ im Arbeitsordner als Skript.
    await writeFile(join(project, 'agents'), "console.log('[]')")
    collectTimings((timing) => timings.push(timing))
    try {
      const result = await windowsPlatform.runClaude(['agents', '--json'], { cwd: project, timing: 'agents' })
      expect(result.exitCode).toBe(0)
      expect(result.stdout.trim()).toBe('[]')
      expect(timings.map(({ operation }) => operation).sort()).toEqual([
        'windows.claude.agents.exit',
        'windows.claude.agents.first-stdout',
        'windows.claude.agents.spawn',
        'windows.claude.agents.stdio-close'
      ])
      expect(timings.every(({ durationMs, failed }) => durationMs >= 0 && !failed)).toBe(true)
    } finally {
      collectTimings(undefined)
    }
  })

  it('startet die gefundene EXE in einer ConPTY im Projektordner', async () => {
    const command = windowsPlatform.claudeTerminal(['-e', 'console.log(process.cwd())'])
    const pty = spawn(command.file, command.args, { cwd: project, env: command.env, cols: 160 })
    let output = ''
    const filter = startFilter(command.startMarker, (data) => (output += data))
    pty.onData(filter.receive)
    const { exitCode } = await new Promise<{ exitCode: number }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pty.kill()
        reject(new Error('Die ConPTY wurde nicht beendet.'))
      }, 5_000)
      pty.onExit((event) => {
        clearTimeout(timeout)
        resolve(event)
      })
    })
    filter.release()
    expect(exitCode).toBe(0)
    expect(output).toContain(project)
  }, 10_000)
})

describe('Arbeits-Thread startet nicht (Nachlauf 02)', () => {
  it('nennt bei EINVAL und ENOMEM den Speicher statt nur den Code', () => {
    for (const code of ['EINVAL', 'ENOMEM']) {
      const failure = readableWorkerFailure(Object.assign(new Error(code), { code })) as Error
      expect(failure.message).toContain('Speicher')
      expect(failure.message).toContain(code)
    }
  })

  it('lässt andere Fehler, wie sie sind', () => {
    const other = new Error('anders')
    expect(readableWorkerFailure(other)).toBe(other)
  })
})

describe('git unter Windows (ADR 0017)', () => {
  const ok = { stdout: 'git version 2.48.1.windows.1', stderr: '', exitCode: 0 }

  function platformWith(git: string | undefined) {
    const deps = {
      find: vi.fn(() => undefined),
      exists: vi.fn(() => false),
      run: vi.fn(async () => ok),
      findGit: vi.fn(() => git),
      runGit: vi.fn(async (): Promise<GitRun> => ok)
    }
    return { deps, platform: createWindowsPlatform(deps) }
  }

  it('sucht git einmal und startet es mit Ordner und Zeitlimit', async () => {
    const { deps, platform } = platformWith('C:/Git/cmd/git.exe')
    await platform.runGit(['--version'], { timeoutMs: 100 })
    await platform.runGit(['status'], { cwd: 'C:/repo', timeoutMs: 200 })
    expect(deps.findGit).toHaveBeenCalledTimes(1)
    expect(deps.runGit).toHaveBeenLastCalledWith('C:/Git/cmd/git.exe', ['status'], 'C:/repo', 200)
  })

  it('gibt ein Signal zum Abbrechen weiter, nur wenn es eins gibt (worktree-management/19)', async () => {
    const { deps, platform } = platformWith('C:/Git/cmd/git.exe')
    const stop = new AbortController()
    await platform.runGit(['worktree', 'add'], { cwd: 'C:/repo', timeoutMs: 200, signal: stop.signal })
    expect(deps.runGit).toHaveBeenLastCalledWith('C:/Git/cmd/git.exe', ['worktree', 'add'], 'C:/repo', 200, stop.signal)
  })

  it('ohne git: „missing“, ohne etwas zu starten', async () => {
    const { deps, platform } = platformWith(undefined)
    expect(await platform.runGit(['--version'], { timeoutMs: 100 })).toEqual({ reason: 'missing' })
    expect(deps.runGit).not.toHaveBeenCalled()
  })

  it('sucht nach „missing“ beim nächsten Aufruf neu', async () => {
    const { deps, platform } = platformWith('C:/git.exe')
    deps.runGit.mockResolvedValueOnce({ reason: 'missing' })
    await platform.runGit(['--version'], { timeoutMs: 100 })
    await platform.runGit(['--version'], { timeoutMs: 100 })
    expect(deps.findGit).toHaveBeenCalledTimes(2)
  })
})

describe('Ergebnis von git im Worker (worktree-management/19)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('verweigert den Worker vor dem Start bei umgebogenem Arbeitsordner', async () => {
    vi.stubEnv('GIT_CONFIG_COUNT', '1')
    vi.stubEnv('GIT_CONFIG_KEY_0', 'core.worktree')
    vi.stubEnv('GIT_CONFIG_VALUE_0', 'anderes-repo')
    expect(await runGitInWorker(process.execPath, ['--version'], undefined, 1000)).toEqual({ reason: 'refused' })
  })

  it('beachtet einen bereits erfolgten Abbruch vor dem Workerstart', async () => {
    vi.stubEnv('GIT_CONFIG', undefined)
    vi.stubEnv('GIT_CONFIG_PARAMETERS', undefined)
    vi.stubEnv('GIT_CONFIG_COUNT', '0')
    const run = await runGitInWorker(process.execPath, ['--version'], undefined, 1000, AbortSignal.abort())
    expect(run).toEqual({ reason: 'failed' })
  })

  it('nennt ein fehlendes git „missing“, ein Zeitlimit „timeout“, alles andere „failed“', () => {
    expect(gitFailure(new ClaudeNotStarted('weg'))).toEqual({ reason: 'missing' })
    expect(gitFailure(new CommandTimedOut('zu lange'))).toEqual({ reason: 'timeout' })
    expect(gitFailure(new Error('kaputt'))).toEqual({ reason: 'failed' })
  })

  it('macht aus einem abgebrochenen Lauf „failed“, sonst bleibt das Ergebnis', () => {
    const run: GitRun = { stdout: '', stderr: '', exitCode: 1 }
    const stop = new AbortController()
    expect(unlessCancelled(run)).toBe(run)
    expect(unlessCancelled(run, stop.signal)).toBe(run)
    stop.abort()
    expect(unlessCancelled(run, stop.signal)).toEqual({ reason: 'failed' })
  })
})

describe('git unter Windows, echt (ADR 0017)', () => {
  skipAllIf(process.platform !== 'win32', 'nur unter Windows: git über den Worker')
  it('findet git.exe im PATH und liest Version und Zustand über den Worker', async () => {
    const platform = createWindowsPlatform()
    const version = await platform.runGit(['--version'], { timeoutMs: 20_000 })
    // Ohne Git auf dem Rechner gibt es nichts zu prüfen.
    if ('reason' in version) return expect(version).toEqual({ reason: 'missing' })
    expect(gitVersionSuffices(version.stdout)).toBe(true)
    const status = await platform.runGit(['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'], {
      cwd: process.cwd(),
      timeoutMs: 20_000
    })
    expect('reason' in status ? status : parseCheckoutStatus(status.stdout)).toMatchObject({
      changes: expect.any(Number)
    })
  }, 30_000)

  it('Abbrechen beendet den Prozess im Worker samt Kindern, lange vor dem Zeitlimit (worktree-management/19)', async () => {
    const stop = new AbortController()
    const started = Date.now()
    // Ein Kind, das länger liefe: `taskkill /T` beendet auch es.
    const script =
      "require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)']); setTimeout(() => {}, 20000)"
    const run = runGitInWorker(process.execPath, ['-e', script], process.cwd(), 20_000, stop.signal)
    setTimeout(() => stop.abort(), 500)
    expect(await run).toEqual({ reason: 'failed' })
    expect(Date.now() - started).toBeLessThan(10_000)
  }, 30_000)
})
