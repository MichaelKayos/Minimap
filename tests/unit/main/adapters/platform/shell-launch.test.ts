import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  chooseUnixShell,
  chooseWindowsShell,
  shellEnvironment
} from '../../../../../src/main/adapters/platform/shell-launch'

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
    systemRoot: string | null
    files: string[]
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
    system: string
    locale: string | null
    input: Record<string, string>
    expected: Record<string, string>
  }[]
}>('shell-environment.json')

describe('Wahl der Shell unter Windows (Entscheidung 5)', () => {
  it.each(choices.windows)('$name', ({ path, programFiles, systemRoot, files, expected }) => {
    const exists = new Set(files)
    expect(
      chooseWindowsShell({
        pathValue: path,
        programFiles,
        systemRoot: systemRoot ?? undefined,
        isFile: (file) => exists.has(file)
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

describe('Umgebung einer Shell je System (Entscheidung 13)', () => {
  it.each(environments.cases)('$name', ({ input, locale, expected }) => {
    expect(shellEnvironment(input, locale ?? undefined)).toEqual(expected)
  })

  it('ändert die Umgebung des Aufrufers nicht', () => {
    const input = { PATH: '/usr/bin', CLAUDECODE: '1' }
    shellEnvironment(input, 'UTF-8')
    expect(input).toEqual({ PATH: '/usr/bin', CLAUDECODE: '1' })
  })
})
