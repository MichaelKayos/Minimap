import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import type { ProgramSearch } from '@src/main/ports/agent-cli'
import type { PlatformId } from '@src/main/ports/host-platform'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-programs-'))
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true, force: true })
})

function program(...parts: string[]): string {
  const file = join(root, ...parts)
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, '')
  chmodSync(file, 0o755)
  return file
}

/** Die Plattform mit dem PATH der Benutzerumgebung; Claude sucht sie selbst. */
function platformWith(id: PlatformId, path: string[]) {
  const separator = id === 'win32' ? ';' : ':'
  return {
    id,
    shellVariables: async <Name extends string>() => ({ PATH: path.join(separator) }) as Partial<Record<Name, string>>,
    locateClaude: vi.fn(async (_search?: ProgramSearch) => ({ file: '/auto/claude' })),
    agentEnvironment: async () => ({ ...process.env })
  }
}

const home = () => join(root, 'home')
const posixOnly = 'nur unter macOS und Linux: braucht das Ausführrecht der Datei'

describe('Programmsuche je Anbieter (cli-aufrufe/07)', () => {
  it('Claude: die Plattform sucht, neu nur auf Wunsch (cli-aufrufe/48)', async () => {
    const platform = platformWith('linux', [])
    const programs = agentPrograms(platform, home)
    expect(await programs.find('claude')).toEqual({ file: '/auto/claude' })
    expect(platform.locateClaude).toHaveBeenLastCalledWith(undefined)
    await programs.find('claude', { fresh: true })
    expect(platform.locateClaude).toHaveBeenLastCalledWith({ fresh: true })
  })

  it('agy: erst der PATH, dann der eigene Ordner von Antigravity', async ({ skip }) => {
    skip(process.platform === 'win32', posixOnly)
    const own = program('home', '.gemini', 'antigravity-cli', 'bin', 'agy')
    const programs = agentPrograms(platformWith('linux', ['relativ', join(root, 'leer')]), home)
    expect(await programs.find('antigravity')).toEqual({ file: own })
    const inPath = program('bin', 'agy')
    const first = agentPrograms(platformWith('linux', [join(root, 'bin')]), home)
    expect(await first.find('antigravity')).toEqual({ file: inPath })
  })

  it('agy unter Windows: agy.exe vor agy.cmd, auch im Ordner der früheren Kontingent-Suche', async () => {
    vi.stubEnv('LOCALAPPDATA', join(root, 'local'))
    const cmd = program('local', 'agy', 'bin', 'agy.cmd')
    const programs = agentPrograms(platformWith('win32', []), home)
    expect(await programs.find('antigravity')).toEqual({ file: cmd })
    const exe = program('local', 'agy', 'bin', 'agy.exe')
    expect(await programs.find('antigravity')).toEqual({ file: exe })
  })

  it('Codex unter Windows: codex.exe aus dem Ordner von npm vor dem PATH', async () => {
    vi.stubEnv('APPDATA', join(root, 'roaming'))
    const inPath = program('bin', 'codex.exe')
    const programs = agentPrograms(platformWith('win32', [join(root, 'bin')]), home)
    expect(await programs.find('codex')).toEqual({ file: inPath })
    const npm = join(
      'roaming',
      'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin'
    )
    const vendored = program(npm, 'codex.exe')
    expect(await programs.find('codex')).toEqual({ file: vendored })
  })

  it.for(['darwin', 'linux'] as const)(
    'Codex unter %s: im PATH der Login-Shell und in ~/.local/bin',
    async (id, { skip }) => {
      skip(process.platform === 'win32', posixOnly)
      const inPath = program('nvm', 'bin', 'codex')
      const programs = agentPrograms(platformWith(id, ['relativ', join(root, 'nvm', 'bin')]), home)
      expect(await programs.find('codex')).toEqual({ file: inPath })
      const local = program('home', '.local', 'bin', 'codex')
      expect(await agentPrograms(platformWith(id, []), home).find('codex')).toEqual({ file: local })
    }
  )

  it('ohne Fund: nichts', async () => {
    const programs = agentPrograms(platformWith('win32', []), home)
    expect(await programs.find('antigravity')).toBeUndefined()
  })

  it('Stand der Datei für die Prüfung; ohne Datei keiner und keine Version', async () => {
    const programs = agentPrograms(platformWith('win32', []), home)
    const file = program('tools', 'agy.exe')
    expect(await programs.identity(file)).toEqual(expect.any(String))
    expect(await programs.identity(join(root, 'fehlt'))).toBeUndefined()
    expect(await programs.version('antigravity', join(root, 'fehlt'))).toBeUndefined()
  })
})
