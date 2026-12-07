import { execFile } from 'node:child_process'
import { copyFile, link, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { promisify } from 'node:util'
import { spawn } from 'node-pty'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { collectTimings, type TimedOperation } from '../../../shared/timing'
import { ClaudeNotStarted, createWindowsPlatform, readableWorkerFailure, windowsPlatform } from './win32'
import { claudeEnvironment } from './win32-launch'

describe('Umgebung für claude unter Windows', () => {
  const OWN = { TERM: 'xterm-256color', COLORTERM: 'truecolor', FORCE_HYPERLINK: '1' }

  it('setzt TERM und COLORTERM selbst: node-pty setzt TERM unter Windows nicht', () => {
    const env = claudeEnvironment({ PATH: 'C:\\bin', TERM: 'dumb' })
    expect(env).toEqual({ PATH: 'C:\\bin', ...OWN })
  })

  it('nimmt NO_COLOR und FORCE_COLOR heraus, in jeder Schreibweise: sonst zeigt claude attach keine Farben', () => {
    const env = claudeEnvironment({ PATH: 'C:\\bin', NO_COLOR: '1', force_color: '0', Term: 'dumb' })
    expect(env).toEqual({ PATH: 'C:\\bin', ...OWN })
  })

  it('nimmt die Kennung des startenden Terminals heraus: Minimap ist das Terminal', () => {
    const env = claudeEnvironment({
      PATH: 'C:\\bin',
      CLAUDE_CONFIG_DIR: 'D:\\claude',
      TERM_PROGRAM: 'vscode',
      TERM_PROGRAM_VERSION: '1.99.0',
      WT_SESSION: 'abc',
      WT_PROFILE_ID: '{1}',
      VSCODE_PID: '42',
      vscode_injection: '1',
      MSYSTEM: 'MINGW64',
      ConEmuANSI: 'ON',
      ANSICON: '80x25',
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli'
    })
    expect(env).toEqual({ PATH: 'C:\\bin', CLAUDE_CONFIG_DIR: 'D:\\claude', ...OWN })
  })

  it('nimmt GIT_ASKPASS aus VS Code und TERMINAL_EMULATOR heraus (B11)', () => {
    const fromVsCode = claudeEnvironment({
      PATH: 'C:\\bin',
      GIT_ASKPASS: 'c:\\Code\\askpass.sh',
      VSCODE_GIT_ASKPASS_NODE: 'Code.exe',
      VSCODE_GIT_IPC_HANDLE: '\\\\.\\pipe\\vscode-git',
      TERMINAL_EMULATOR: 'JetBrains-JediTerm'
    })
    expect(fromVsCode).toEqual({ PATH: 'C:\\bin', ...OWN })
    // Ein eigenes GIT_ASKPASS ohne VS Code bleibt.
    expect(claudeEnvironment({ PATH: 'C:\\bin', GIT_ASKPASS: 'C:\\tools\\askpass.exe' }))
      .toEqual({ PATH: 'C:\\bin', GIT_ASKPASS: 'C:\\tools\\askpass.exe', ...OWN })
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
      })
    }
    return { deps, present, platform: createWindowsPlatform(deps) }
  }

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

  it('sucht bei findClaude jedes Mal neu: Start der App und „Erneut prüfen“', async () => {
    const { deps, platform } = platformWith()
    await platform.findClaude()
    await platform.findClaude()
    await platform.runClaude(['agents'])
    expect(deps.find).toHaveBeenCalledTimes(2)
  })

  it('prüft vor einem Terminal, ob das Gemerkte noch da ist', () => {
    const { deps, present, platform } = platformWith()
    platform.claudeTerminal(['attach', 'a'])
    present.clear()
    expect(() => platform.claudeTerminal(['attach', 'a'])).toThrow()
    expect(deps.find).toHaveBeenCalledTimes(2)
  })
})

describe.runIf(process.platform === 'win32')('Windows-Plattform', () => {
  let root: string
  let executable: string
  let project: string

  beforeAll(async () => {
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
    vi.stubEnv('PATH', [
      'relativer-ordner',
      `"${join(root, 'Test Programme')}"`,
      process.env.PATH
    ].join(delimiter))
  })

  afterEach(() => vi.unstubAllEnvs())
  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true })
  })

  it('findet die EXE und übergibt Argumente unverändert im gewählten Ordner', async () => {
    expect(await windowsPlatform.findClaude()).toMatchObject({ stdout: executable, exitCode: 0 })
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
    expect(windowsPlatform.claudeTerminal(['attach', 'abc']).env)
      .toMatchObject({ TERM: 'xterm-256color', COLORTERM: 'truecolor' })
    const script = 'console.log(JSON.stringify([process.env.TERM, process.env.COLORTERM]))'
    const result = await windowsPlatform.runClaude(['-e', script])
    expect(JSON.parse(result.stdout)).toEqual(['xterm-256color', 'truecolor'])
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
    const filter = command.outputFilter((data) => (output += data))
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
