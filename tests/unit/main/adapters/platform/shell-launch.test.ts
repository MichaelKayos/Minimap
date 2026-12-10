import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createMacPlatform } from '../../../../../src/main/adapters/platform/darwin'
import { createLinuxPlatform } from '../../../../../src/main/adapters/platform/linux'
import {
  chooseUnixShell,
  chooseWindowsShell,
  shellEnvironment,
  type ShellHost
} from '../../../../../src/main/adapters/platform/shell-launch'
import { createWindowsPlatform } from '../../../../../src/main/adapters/platform/win32'
import type { HostPlatform, PlatformId } from '../../../../../src/main/ports/host-platform'

const fixtures = join(import.meta.dirname, '../../../../../fixtures/platform')
const read = <T>(name: string): T => JSON.parse(readFileSync(join(fixtures, name), 'utf8')) as T

interface Choice {
  file: string
  args: string[]
  name: string
}

/** Welche Shell „Neues Terminal“ startet, auch für eine zweite Implementierung (terminal/42). */
const choices = read<{
  windows: {
    name: string
    path: string
    programFiles: string[]
    localAppData: string | null
    systemRoot: string | null
    files: string[]
    aliases: string[]
    expected: Choice
  }[]
  unix: {
    name: string
    system: 'darwin' | 'linux'
    shell: string | null
    userShell: string | null
    files: string[]
    expected: Choice
  }[]
}>('shell-choice.json')

const environments = read<{
  cases: {
    name: string
    system: PlatformId
    input: Record<string, string>
    expected: Record<string, string>
  }[]
}>('shell-environment.json')

describe('Wahl der Shell unter Windows (Entscheidung 5)', () => {
  it.each(choices.windows)('$name', ({ path, programFiles, localAppData, systemRoot, files, aliases, expected }) => {
    const readable = new Set(files)
    const entries = new Set([...files, ...aliases])
    expect(
      chooseWindowsShell({
        pathValue: path,
        programFiles,
        localAppData: localAppData ?? undefined,
        systemRoot: systemRoot ?? undefined,
        isFile: (file) => readable.has(file),
        exists: (file) => entries.has(file)
      })
    ).toEqual(expected)
  })
})

describe('Wahl der Shell unter macOS und Linux (Entscheidung 5)', () => {
  it.each(choices.unix)('$name', ({ system, shell, userShell, files, expected }) => {
    const exists = new Set(files)
    expect(
      chooseUnixShell({
        system,
        shell: shell ?? undefined,
        userShell: userShell ?? undefined,
        isFile: (file) => exists.has(file)
      })
    ).toEqual(expected)
  })
})

/** Ein System, wie es die Plattform beim Start einer Shell liest. */
function hostOf(env: NodeJS.ProcessEnv, files: readonly string[] = [], userShell?: string): ShellHost {
  const present = new Set(files)
  return {
    env: () => env,
    isFile: (path) => present.has(path),
    exists: (path) => present.has(path),
    userShell: () => userShell
  }
}

/** Die echte Plattform des Systems, mit vorgegebenem System statt `process.env` und Dateisystem. */
function platformOf(system: PlatformId, host: ShellHost): HostPlatform {
  if (system === 'darwin') return createMacPlatform(undefined, undefined, host)
  if (system === 'linux') return createLinuxPlatform(undefined, undefined, '/bin/bash', host)
  return createWindowsPlatform(undefined, host)
}

describe('Umgebung einer Shell je System (Entscheidung 13)', () => {
  it.each(environments.cases)('$name', ({ system, input, expected }) => {
    expect(platformOf(system, hostOf(input)).shellTerminal().env).toEqual(expected)
  })

  it('ändert die Umgebung des Aufrufers nicht', () => {
    const input = { PATH: '/usr/bin', CLAUDECODE: '1' }
    shellEnvironment(input, 'UTF-8')
    expect(input).toEqual({ PATH: '/usr/bin', CLAUDECODE: '1' })
  })
})

describe('shellTerminal() der Plattformen: Shell, Argumente und Umgebung aus dem System (terminal/42)', () => {
  const foreign = {
    ELECTRON_RUN_AS_NODE: '1',
    VSCODE_PID: '7',
    CLAUDECODE: '1',
    CLAUDE_CODE_ENTRYPOINT: 'cli',
    TERM_PROGRAM: 'vscode'
  }

  it('macOS: $SHELL als Login-Shell, ohne Fremdes, mit LC_CTYPE=UTF-8', () => {
    const host = hostOf({ ...foreign, PATH: '/usr/bin', SHELL: '/opt/homebrew/bin/fish' }, ['/opt/homebrew/bin/fish'])
    expect(platformOf('darwin', host).shellTerminal()).toEqual({
      file: '/opt/homebrew/bin/fish',
      args: ['-l'],
      name: 'fish',
      env: {
        PATH: '/usr/bin',
        SHELL: '/opt/homebrew/bin/fish',
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor',
        LC_CTYPE: 'UTF-8'
      }
    })
  })

  it('Linux: ohne $SHELL die Shell des Kontos; /bin/false gilt als keine, dann /bin/bash; Locale C.UTF-8', () => {
    const fromAccount = hostOf({ ...foreign, PATH: '/usr/bin' }, ['/usr/bin/zsh'], '/usr/bin/zsh')
    expect(platformOf('linux', fromAccount).shellTerminal()).toEqual({
      file: '/usr/bin/zsh',
      args: ['-l'],
      name: 'zsh',
      env: { PATH: '/usr/bin', TERM: 'xterm-256color', COLORTERM: 'truecolor', LC_CTYPE: 'C.UTF-8' }
    })
    const noShell = hostOf({ PATH: '/usr/bin', LANG: 'de_DE.UTF-8' }, ['/bin/false'], '/bin/false')
    expect(platformOf('linux', noShell).shellTerminal()).toMatchObject({
      file: '/bin/bash',
      args: ['-l'],
      env: { PATH: '/usr/bin', LANG: 'de_DE.UTF-8', TERM: 'xterm-256color', COLORTERM: 'truecolor' }
    })
    expect(platformOf('linux', noShell).shellTerminal().env).not.toHaveProperty('LC_CTYPE')
  })

  it('Windows: pwsh aus PATH, Program Files oder Store, ohne Argumente und ohne Locale-Rückfall', () => {
    const env = {
      ...foreign,
      Path: 'C:\\Windows\\system32',
      ProgramFiles: 'C:\\Program Files',
      LOCALAPPDATA: 'C:\\Users\\luis\\AppData\\Local',
      SystemRoot: 'C:\\Windows'
    }
    const store = 'C:\\Users\\luis\\AppData\\Local\\Microsoft\\WindowsApps\\pwsh.exe'
    const alias: ShellHost = { ...hostOf(env), exists: (path) => path === store }
    expect(platformOf('win32', alias).shellTerminal()).toEqual({
      file: store,
      args: [],
      name: 'pwsh',
      env: {
        Path: 'C:\\Windows\\system32',
        ProgramFiles: 'C:\\Program Files',
        LOCALAPPDATA: 'C:\\Users\\luis\\AppData\\Local',
        SystemRoot: 'C:\\Windows',
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor'
      }
    })
    expect(platformOf('win32', hostOf(env)).shellTerminal()).toMatchObject({
      file: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      name: 'powershell'
    })
  })
})
