import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  chooseLaunch,
  claudeAbsent,
  chosenProgramLaunch,
  findClaudeLaunch,
  searchFoldersOf,
  shimTargetOf,
  type ClaudeLaunch
} from '@src/main/adapters/platform/win32-launch'

/** Die Regeln als Daten, auch für eine zweite Implementierung (testarchitektur/17). Pfade sind Windows-Text. */
interface Rules {
  shimTargetOf: { name: string; text: string; expected: string | null }[]
  searchFoldersOf: { name: string; pathValue: string; home: string; expected: string[] }[]
  /** `files`: Pfad → Inhalt; `null` heißt Datei, die sich nicht lesen lässt. */
  chooseLaunch: {
    name: string
    folders: string[]
    files: Record<string, string | null>
    expected: ClaudeLaunch | null
  }[]
}

const rules = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../../../fixtures/platform', 'win32-launch.json'), 'utf8')
) as Rules

describe('Startregeln für claude unter Windows (reine Regeln)', () => {
  describe('Ziel eines Shims', () => {
    it.each(rules.shimTargetOf)('$name', ({ text, expected }) => {
      expect(shimTargetOf(text)).toBe(expected ?? undefined)
    })
  })

  describe('Ordner aus dem PATH', () => {
    it.each(rules.searchFoldersOf)('$name', ({ pathValue, home, expected }) => {
      expect(searchFoldersOf(pathValue, home)).toEqual(expected)
    })
  })

  describe('Auswahl', () => {
    it.each(rules.chooseLaunch)('$name', ({ folders, files, expected }) => {
      const lookup = {
        isFile: (path: string) => path in files,
        readText: (path: string) => files[path] ?? undefined
      }
      expect(chooseLaunch(folders, lookup)).toEqual(expected ?? undefined)
    })
  })
})

/** Legt eine Datei samt Ordnern an. */
function touch(file: string, text = ''): void {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

const cli = (npm: string) => join(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js')

/** So legt npm (cmd-shim) `claude.cmd` an. */
const npmShim = `@ECHO off
GOTO start
:find_dp0
SET dp0=%~dp0
EXIT /b
:start
SETLOCAL
CALL :find_dp0

IF EXIST "%dp0%\\node.exe" (
  SET "_prog=%dp0%\\node.exe"
) ELSE (
  SET "_prog=node"
  SET PATHEXT=%PATHEXT:;.JS;=;%
)

endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*
`

const roots: string[] = []
function folder(): string {
  const root = mkdtempSync(join(tmpdir(), 'minimap-launch-'))
  roots.push(root)
  return root
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('claude unter Windows finden', () => {
  it('nimmt claude.exe direkt', () => {
    const bin = folder()
    writeFileSync(join(bin, 'claude.exe'), '')

    expect(findClaudeLaunch(bin, folder())).toEqual({
      found: join(bin, 'claude.exe'),
      file: join(bin, 'claude.exe'),
      prefixArgs: []
    })
  })

  it('startet für claude.cmd aus npm das Skript mit Node, ohne cmd.exe', () => {
    const npm = folder()
    const nodeBin = folder()
    writeFileSync(join(npm, 'claude.cmd'), npmShim)
    touch(cli(npm))
    writeFileSync(join(nodeBin, 'node.exe'), '')

    expect(findClaudeLaunch([npm, nodeBin].join(delimiter), folder())).toEqual({
      found: join(npm, 'claude.cmd'),
      file: join(nodeBin, 'node.exe'),
      prefixArgs: [cli(npm)]
    })
  })

  it('nimmt das node.exe neben claude.cmd, wenn es eines gibt', () => {
    const npm = folder()
    writeFileSync(join(npm, 'claude.cmd'), npmShim)
    touch(cli(npm))
    writeFileSync(join(npm, 'node.exe'), '')

    expect(findClaudeLaunch(npm, folder())?.file).toBe(join(npm, 'node.exe'))
  })

  it('startet ein Programm, auf das claude.cmd zeigt, direkt', () => {
    const npm = folder()
    writeFileSync(join(npm, 'claude.cmd'), '@"%~dp0\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe" %*\r\n')
    touch(join(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'))

    expect(findClaudeLaunch(npm, folder())).toMatchObject({
      file: join(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
      prefixArgs: []
    })
  })

  it('zieht claude.exe im selben Ordner vor und sucht auch im Benutzerordner', () => {
    const home = folder()
    const local = join(home, '.local', 'bin')
    mkdirSync(local, { recursive: true })
    writeFileSync(join(local, 'claude.exe'), '')

    expect(findClaudeLaunch('', home)?.file).toBe(join(local, 'claude.exe'))
  })

  it('übergeht eine unlesbare claude.cmd und relative Einträge', () => {
    const strange = folder()
    writeFileSync(join(strange, 'claude.cmd'), '@echo nichts\r\n')

    expect(findClaudeLaunch([strange, 'relativ'].join(delimiter), folder())).toBeUndefined()
  })
})

describe('claude fehlt unter Windows sicher', () => {
  const failing = (code: string) => () => {
    throw Object.assign(new Error(code), { code })
  }
  it.each<[string, string, () => unknown, boolean]>([
    ['es liegt nirgends etwas mit dem Namen', 'C:\\a;C:\\b', failing('ENOENT'), true],
    ['ein Ordner im PATH ist eine Datei', 'C:\\a', failing('ENOTDIR'), true],
    ['etwas liegt da, auch wenn es sich nicht starten lässt', 'C:\\a', () => ({}), false],
    ['ein Ordner lässt sich nicht einsehen', 'C:\\a', failing('EACCES'), false],
    ['ein Laufwerk antwortet nicht', 'C:\\a', failing('UNKNOWN'), false],
    ['es gibt keinen Ordner zum Suchen', '', failing('ENOENT'), false]
  ])('%s', (_name, path, look, expected) => {
    expect(claudeAbsent(path, '', look)).toBe(expected)
  })
})

describe('gewählter Pfad für claude unter Windows (cli-aufrufe/07)', () => {
  it('startet eine gewählte .exe direkt, auch unter anderem Namen', () => {
    const bin = folder()
    const file = join(bin, 'claude-2.exe')
    writeFileSync(file, '')
    expect(chosenProgramLaunch(file, '')).toEqual({ found: file, file, prefixArgs: [] })
  })

  it('startet eine gewählte Batch-Datei über ihr Ziel, mit dem node.exe daneben', () => {
    const npm = folder()
    const file = join(npm, 'claude.cmd')
    writeFileSync(file, npmShim)
    touch(cli(npm))
    writeFileSync(join(npm, 'node.exe'), '')
    expect(chosenProgramLaunch(file, '')).toEqual({ found: file, file: join(npm, 'node.exe'), prefixArgs: [cli(npm)] })
  })

  it('startet weder eine fehlende Datei noch eine andere Art', () => {
    const bin = folder()
    writeFileSync(join(bin, 'claude.ps1'), '')
    expect(chosenProgramLaunch(join(bin, 'claude.exe'), '')).toBeUndefined()
    expect(chosenProgramLaunch(join(bin, 'claude.ps1'), '')).toBeUndefined()
  })
})
