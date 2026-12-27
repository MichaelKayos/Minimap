/** Teams und ihre Backlogs über `az` (azure-devops/14): Argumente und die Antworten, wie der Dienst sie gibt. */
import { mkdtempSync, readFileSync, realpathSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { azureCliOn } from '@src/main/adapters/azure-cli'

const system = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const standIn = join(import.meta.dirname, '../../../../fakes/azure-cli.mjs')
const connection = { organization: 'nordlicht', project: 'Übersicht Süd' }
const signal = new AbortController().signal
vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

let home: string
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-az-team-')))
})
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))
function client(answers: Record<string, unknown>) {
  const outputs = Object.entries(answers).map(([name, answer]) => [name, { stdout: JSON.stringify(answer) }])
  writeFileSync(join(home, 'az.json'), JSON.stringify(Object.fromEntries(outputs)))
  return azureCliOn(system, {
    home,
    bodyFolder: join(home, 'bodys'),
    program: () => ({ file: process.execPath, before: [standIn] })
  })
}
const calls = (): string[][] => {
  const file = join(home, 'calls.jsonl')
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').trim().split('\n')
  return lines.map((line) => (JSON.parse(line) as { args: string[] }).args)
}
describe('Teams (azure-devops/14)', () => {
  const id = '7f0c1a52-93a5-4c7e-8d5e-0b8f7a1c2d3e'
  const areas = (referenceName: string) => ({
    field: { referenceName, url: 'x' },
    values: [{ value: String.raw`Übersicht Süd\Portal`, includeChildren: true }]
  })
  const settings = (path: string) => ({ backlogIteration: { name: 'x', path } })

  it('liest die Teams nur dieses Projekts', async () => {
    const azure = client({ devops: [{ id, name: 'Portal', description: 'x' }] })
    expect(await azure.teams(connection, 51, signal)).toEqual({ value: [{ id, name: 'Portal' }] })
    expect(calls()).toEqual([
      [
        ...['devops', 'team', 'list', '--org=https://dev.azure.com/nordlicht', '--project=Übersicht Süd', '--top=51'],
        ...['--detect', 'false', '--output', 'json']
      ]
    ])
  })

  it.each([
    ['', ''],
    [String.raw`\Iteration 1`, 'Iteration 1']
  ])('liest Bereiche und Backlog-Iteration „%s“ über die Kennung des Teams', async (path, iteration) => {
    const azure = client({ teamfieldvalues: areas('System.AreaPath'), teamsettings: settings(path) })
    expect(await azure.teamScope(connection, id, signal)).toEqual({
      value: { areas: [{ path: String.raw`Übersicht Süd\Portal`, children: true }], iteration }
    })
    const args = (resource: string) => [
      ...['devops', 'invoke', '--org=https://dev.azure.com/nordlicht', '--area=work', `--resource=${resource}`],
      ...['--route-parameters', 'project=Übersicht Süd', `team=${id}`],
      ...['--api-version=7.1', '--detect', 'false', '--output', 'json']
    ]
    const sent = calls()
    expect(sent).toHaveLength(2)
    expect(sent).toEqual(expect.arrayContaining([args('teamfieldvalues'), args('teamsettings')]))
  })

  it('ein eigenes Feld statt der Bereiche ist kein Backlog; eine fehlende Backlog-Iteration ein Grund', async () => {
    const own = client({ teamfieldvalues: areas('Custom.Team'), teamsettings: settings('') })
    expect(await own.teamScope(connection, id, signal)).toEqual({ value: null })
    const without = client({ teamfieldvalues: areas('System.AreaPath'), teamsettings: {} })
    expect(await without.teamScope(connection, id, signal)).toEqual({ reason: 'unavailable' })
  })

  it('an az geht nur eine Kennung, nie ein Name oder ein Pfad auf eine Datei', async () => {
    const azure = client({})
    for (const team of ['Portal', '@geheim.txt', `${id} x`])
      expect(await azure.teamScope(connection, team, signal)).toEqual({ reason: 'unavailable' })
    expect(await azure.teams({ ...connection, project: '@geheim.txt' }, 51, signal)).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })
})
