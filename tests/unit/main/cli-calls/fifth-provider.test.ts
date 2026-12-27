/**
 * Ein fünfter Anbieter braucht nur einen Eintrag der Tabelle, seine Wege und seinen Adapter (cli-aufrufe/54): Suche,
 * Version, Hilfe, Vorschau, Start, gespeicherte Abweichungen und Vertrag nehmen ihn ohne eine weitere Stelle.
 */
import { execFile } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { programLaunch } from '@src/main/adapters/agent-programs/batch-launch'
import { callPreparation } from '@src/main/cli-calls'
import type { CliCalls } from '@src/main/ports/agent-cli'
import type { PlatformId } from '@src/main/ports/host-platform'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { PROGRAM_PROVIDERS, readCliCallFile } from '@src/shared/cli-calls/overrides'
import { previewCall, previewCalls } from '@src/shared/cli-calls/preview'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { pathsOf, readCliCallPaths } from '@src/shared/cli-calls/stored'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCalls } from '@src/shared/contract/cli-calls'
import { programsOver } from '@tests/fakes/programs'

vi.mock('@src/shared/cli-calls/providers', async (original) => {
  const { FIFTH } = await import('@tests/support/fifth-provider')
  const module = await original<typeof import('@src/shared/cli-calls/providers')>()
  return { ...module, CLI_PROVIDERS: { ...module.CLI_PROVIDERS, beispiel: FIFTH } }
})
vi.mock('@src/shared/cli-calls/catalog', async (original) => {
  const { FIFTH_PATHS } = await import('@tests/support/fifth-provider')
  const module = await original<typeof import('@src/shared/cli-calls/catalog')>()
  const all = [...module.CLI_CALL_PATHS, ...FIFTH_PATHS]
  return { CLI_CALL_PATHS: all, cliCallPath: (id: string) => all.find((path) => path.id === id) }
})

const beispiel = 'beispiel' as ProgramProvider
const turn = 'beispiel.turn'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-fuenfter-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Die CLI des Anbieters, wie seine Installation sie ablegt: ein Skript für `node`, unter Windows mit Shim. */
function install(version: string): string {
  const folder = join(root, '.bsp', 'bin')
  mkdirSync(folder, { recursive: true })
  const body = `const args = process.argv.slice(2)
const answers = { '--version': 'bsp ${version}', '--help': '-m, --model  --mode  --leise' }
process.stdout.write(answers[args[0]] ?? JSON.stringify(args))`
  if (process.platform === 'win32') {
    writeFileSync(join(folder, 'bsp.js'), body)
    writeFileSync(join(folder, 'bsp.cmd'), '@ECHO off\r\n"%_prog%"  "%dp0%\\bsp.js" %*\r\n')
    return join(folder, 'bsp.cmd')
  }
  const file = join(folder, 'bsp')
  writeFileSync(file, `#!${process.execPath}\n${body}`)
  chmodSync(file, 0o755)
  return file
}

const platform = {
  id: process.platform as PlatformId,
  shellVariables: async () => ({}),
  locateClaude: async () => undefined,
  agentEnvironment: async () => ({ ...process.env }) as Record<string, string>
}

function service(turnOverrides: PathOverrides = {}) {
  const stored = (path: string) => (path === turn ? turnOverrides : {})
  const programs = programsOver(
    agentPrograms(platform, () => root),
    stored
  )
  return { programs, calls: callPreparation({ programs, stored, platform }) }
}

/** Der Adapter des Anbieters: nennt dem Startdienst Weg, Werte und Profil und startet genau das Ergebnis. */
async function runTurn({ prepare }: Pick<CliCalls, 'prepare'>, prompt: string) {
  const plan = await prepare(turn, {
    values: { model: { value: 'gross' } },
    profile: { id: 'workspace' },
    input: { kind: 'argument', value: prompt }
  })
  if ('reason' in plan) return plan
  const launch = programLaunch(plan.program!, plan.args)!
  const { stdout } = await promisify(execFile)(launch.file, launch.args, { env: plan.environment })
  return JSON.parse(stdout) as string[]
}

describe('Ein fünfter Anbieter aus Tabelle, Wegen und Adapter', { timeout: 30_000 }, () => {
  it('Programmsuche, Version und Hilfe nehmen ihn aus der Tabelle', async () => {
    expect(await service().programs.locate(beispiel)).toEqual({ reason: 'program-missing' })
    const file = install('2.10.0')
    const { programs } = service()
    expect(await programs.locate(beispiel)).toEqual({ file })
    expect(await programs.version(beispiel)).toEqual({ file, version: '2.10.0' })
    expect(await programs.help(turn)).toContain('--leise')
  })

  it('ein zu altes Programm ist program-incompatible', async () => {
    const file = install('2.0.9')
    const old = { reason: 'program-incompatible', file, version: '2.0.9' }
    expect(await service().programs.version(beispiel)).toEqual(old)
  })

  it('startet, was die Vorschau zeigt, mit Zusatzargumenten und Vorlagenvariablen', async () => {
    install('2.1.0')
    const overrides = { extra: ['--leise', '{{anbieter}}'] }
    const args = await runTurn(service(overrides).calls, 'Los')
    expect(args).toEqual(['--model', 'gross', '--mode', 'fragen', '--leise', 'beispiel', '--', 'Los'])
    const preview = previewCall(turn, overrides, { id: 'workspace' }, {})
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.args.map((arg) => ({ '<model>': 'gross', '<prompt>': 'Los' })[arg] ?? arg)).toEqual(args)
    expect(previewCalls('beispiel.probe', {})?.map(({ call }) => call)).toEqual(['version', 'help'])
  })

  it('weist unbekannte und feste Flags ab, auch unter ihrem Alias', async () => {
    install('2.1.0')
    expect(await runTurn(service({ extra: ['--laut'] }).calls, 'Los')).toEqual({ reason: 'flag-unknown' })
    expect(await runTurn(service({ extra: ['-m'] }).calls, 'Los')).toEqual({ reason: 'flag-locked' })
  })

  it('hält die Regel seines unbeaufsichtigten Wegs, und die Abbildung zeigt die Lockerung', async () => {
    install('2.1.0')
    const overrides: PathOverrides = { profiles: { workspace: { mode: { value: 'frei' } } } }
    expect(await runTurn(service(overrides).calls, 'Los')).toContain('fragen')
    expect(await runTurn(service(overrides).calls, 'Los')).not.toContain('frei')
    const row = previewProfiles(turn, overrides).find(({ profile }) => profile === 'workspace')?.rows[0]
    expect(row).toMatchObject({ state: 'changed', loosens: 'mode' })
  })

  it('Auswahllisten, Vertrag und gespeicherte Daten kennen ihn', () => {
    expect(PROGRAM_PROVIDERS).toContain('beispiel')
    expect(pathsOf(beispiel)).toEqual(['beispiel.probe', turn])
    expect(v.is(cliCalls.program.input, { provider: 'beispiel', action: 'read' })).toBe(true)
    expect(v.is(cliCalls.preview.input, { path: turn })).toBe(true)
    expect(v.is(cliCalls.resetOverride.input, { scope: 'provider', provider: 'beispiel' })).toBe(true)
    expect(readCliCallFile({ programs: { beispiel: '/opt/bsp' } })).toEqual({
      programs: { beispiel: '/opt/bsp' },
      invalid: []
    })
    const paths = { [turn]: { extra: ['--leise'] } }
    expect(readCliCallPaths({ paths })).toEqual({ paths, invalid: [] })
    expect(CLI_CALL_PATHS.at(-1)?.id).toBe(turn)
  })
})
