import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { programLaunch } from '@src/main/adapters/agent-programs/batch-launch'

const windowsOnly = 'nur unter Windows: liest einen echten Shim und startet sein Ziel'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-batch-'))
})
afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const platform = {
  id: 'win32' as const,
  shellVariables: async <Name extends string>() => ({}) as Partial<Record<Name, string>>,
  locateClaude: vi.fn(async () => undefined),
  agentEnvironment: async () => ({ ...process.env })
}

/** Ein Shim wie von npm: ruft `node` mit dem Skript daneben und `%*`. */
function shim(folder: string, name: string, script: string, body: string): string {
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, script), body)
  const file = join(folder, name)
  writeFileSync(file, `@ECHO off\r\n"%_prog%"  "%dp0%\\${script}" %*\r\n`)
  return file
}

const echo = 'process.stdout.write(JSON.stringify(process.argv.slice(2)))'

describe('agy.cmd über sein Ziel (cli-aufrufe/07, Q30)', () => {
  it('eine .exe und jedes Programm außerhalb von Windows starten direkt', () => {
    expect(programLaunch('C:\\agy\\agy.exe', ['--version'], 'win32')).toEqual({
      file: 'C:\\agy\\agy.exe',
      args: ['--version']
    })
    expect(programLaunch('/opt/agy.cmd', ['--version'], 'linux')).toEqual({ file: '/opt/agy.cmd', args: ['--version'] })
    // Ohne Angabe des Systems zeigt der Pfad Windows: mit Laufwerk oder UNC-Präfix.
    expect(programLaunch('/opt/agy.cmd', [])).toEqual({ file: '/opt/agy.cmd', args: [] })
  })

  it('ein Shim ohne lesbares Ziel startet nicht, auch keine .bat', () => {
    const file = join(root, 'agy.cmd')
    writeFileSync(file, '@echo 1.4.2\r\n')
    expect(programLaunch(file, ['--version'], 'win32')).toBeUndefined()
    expect(programLaunch(join(root, 'fehlt.cmd'), [], 'win32')).toBeUndefined()
    writeFileSync(join(root, 'agy.bat'), '@echo 1.4.2\r\n')
    expect(programLaunch(join(root, 'agy.bat'), [], 'win32')).toBeUndefined()
  })

  it('ein gewähltes agy.cmd nennt seine Version über sein Ziel', async ({ skip }) => {
    skip(process.platform !== 'win32', windowsOnly)
    const file = shim(root, 'agy.cmd', 'agy.js', "process.stdout.write('1.4.2\\n')")
    expect(await agentPrograms(platform).version('antigravity', file)).toBe('1.4.2\n')
  })

  it('ein agy.cmd ohne Ziel antwortet nicht und ist damit program-incompatible', async ({ skip }) => {
    skip(process.platform !== 'win32', windowsOnly)
    const file = join(root, 'agy.cmd')
    writeFileSync(file, '@echo 1.4.2\r\n')
    expect(await agentPrograms(platform).version('antigravity', file)).toBeUndefined()
  })

  it('ein gewähltes codex.cmd bleibt ohne Antwort und damit program-incompatible', async ({ skip }) => {
    skip(process.platform !== 'win32', windowsOnly)
    const file = shim(root, 'codex.cmd', 'codex.js', "process.stdout.write('codex-cli 0.175.0')")
    expect(await agentPrograms(platform).version('codex', file)).toBeUndefined()
  })

  it('mehrzeiliger Prompt und Sonderzeichen kommen durch den Shim unverändert an', async ({ skip }) => {
    skip(process.platform !== 'win32', windowsOnly)
    const file = shim(join(root, 'mit leer'), 'agy.cmd', 'agy.js', echo)
    const args = [
      '--print=Zeile eins\nZeile zwei\r\nund drei',
      'a & echo x',
      '%PATH%',
      'sag "hallo"',
      'ende\\',
      '!x! ^b <in> | out',
      ''
    ]
    const launch = programLaunch(file, args, 'win32')!
    expect(launch.file).toMatch(/node\.exe$/i)
    const { stdout } = await promisify(execFile)(launch.file, launch.args, { windowsHide: true })
    expect(JSON.parse(String(stdout))).toEqual(args)
  })
})
