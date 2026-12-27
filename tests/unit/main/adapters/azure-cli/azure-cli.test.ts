/** Der Adapter mit einem Ersatz für `az` als echtem Prozess (`tests/fakes/azure-cli.mjs`); kein Aufruf verlässt den Rechner. Start und Ende des Prozesses je System: `process.platform.test.ts`. */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { azureCliOn, type AzureCliOptions } from '@src/main/adapters/azure-cli'

const system = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const standIn = join(import.meta.dirname, '../../../../fakes/azure-cli.mjs')
const connection = { organization: 'nordlicht', project: 'Übersicht Süd' }
const SECRET = 'beispielwert-4711-geheim'

// Echte Prozesse starten unter Last langsam. Vor den Tests, sonst gilt es für den laufenden nicht.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

let home: string
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-az-')))
})
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))

interface Call {
  args: string[]
  body?: Record<string, unknown>
  cwd: string
  env: Record<string, string>
}
const calls = (): Call[] => {
  const file = join(home, 'calls.jsonl')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as Call)
}

const version = { stdout: JSON.stringify({ 'azure-cli': '2.85.0', extensions: { 'azure-devops': '1.0.3' } }) }
const found = { stdout: JSON.stringify({ id: 'a1', name: 'Übersicht Süd', state: 'wellFormed' }) }

function client(answers: Record<string, object>, options: Partial<AzureCliOptions> = {}) {
  writeFileSync(join(home, 'az.json'), JSON.stringify({ version, devops: found, ...answers }))
  return azureCliOn(system, {
    home,
    bodyFolder: join(home, 'bodys'),
    env: { ...process.env, AZURE_DEVOPS_EXT_PAT: SECRET, GITHUB_TOKEN: SECRET },
    program: () => ({ file: process.execPath, before: [standIn] }),
    ...options
  })
}
const never = () => new AbortController().signal

describe('Port AzureDevOps über az (azure-devops/02)', () => {
  it('bietet nur benannte lesende Vorgänge', () => {
    expect(Object.keys(client({}))).toEqual([
      'project',
      'workItemTypes',
      'openWorkItemIds',
      'workItemTextFields',
      'workItems',
      'workItemStandings',
      'teams',
      'teamScope',
      'pullRequests',
      'pullRequest',
      'pullRequestThreads',
      'pullRequestPolicies',
      'pullRequestRuns',
      'pullRequestStatuses',
      'pullRequestIteration',
      'branchTip',
      'account'
    ])
  })

  it('project: prüft die Erweiterung und liest das Projekt mit genau diesen Argumenten; Umlaute bleiben', async () => {
    expect(await client({}).project(connection, never())).toEqual({ value: { id: 'a1', name: 'Übersicht Süd' } })
    expect(calls().map(({ args }) => args)).toEqual([
      ['version', '--output', 'json'],
      [
        'devops',
        'project',
        'show',
        '--org=https://dev.azure.com/nordlicht',
        '--project=Übersicht Süd',
        '--detect',
        'false',
        '--output',
        'json'
      ]
    ])
  })

  it('läuft im Nutzerordner, ohne Selbstinstallation und Telemetrie, nur mit den aufgezählten Variablen', async () => {
    await client({}).project(connection, never())
    for (const { cwd, env } of calls()) {
      expect(cwd).toBe(home)
      expect(env).toMatchObject({ AZURE_EXTENSION_USE_DYNAMIC_INSTALL: 'no', AZURE_CORE_COLLECT_TELEMETRY: 'no' })
      expect(env['AZURE_DEVOPS_EXT_PAT']).toBe(SECRET)
      expect(env).not.toHaveProperty('GITHUB_TOKEN')
    }
  })

  it('Sonderzeichen einer Shell kommen als Text an', async () => {
    const project = 'Nord !^`(x)'
    await client({}).project({ ...connection, project }, never())
    expect(calls()[1]?.args).toContain(`--project=${project}`)
  })

  it('kein Aufruf mit @pfad auf eine vorhandene Datei, einer Adresse oder einem ungültigen Namen', async () => {
    const file = join(home, 'geheim.txt')
    writeFileSync(file, SECRET)
    const azure = client({})
    for (const value of [
      { ...connection, project: `@${file}` },
      { ...connection, project: '@geheim.txt' },
      { ...connection, project: 'project=@geheim.txt' },
      { ...connection, organization: '@geheim.txt' },
      { ...connection, organization: 'https://evil.example' },
      { ...connection, organization: 'evil.example' },
      { ...connection, organization: 'nordlicht/../evil' }
    ])
      expect(await azure.project(value, never())).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })

  it('ohne az und ohne Erweiterung nennt er den Grund und ruft das Projekt nicht ab', async () => {
    expect(await client({}, { program: () => undefined }).project(connection, never())).toEqual({
      reason: 'program-missing'
    })
    expect(
      await client({}, { program: () => ({ file: join(home, 'fehlt.exe'), before: [] }) }).project(connection, never())
    ).toEqual({ reason: 'program-missing' })
    expect(calls()).toEqual([])
    const bare = client({ version: { stdout: '{"azure-cli":"2.85.0","extensions":{}}' } })
    expect(await bare.project(connection, never())).toEqual({ reason: 'extension-missing' })
    expect(calls().map(({ args }) => args[0])).toEqual(['version'])
  })

  it('ein Fehler ist nur ein Grund: weder Token noch Umgebung stehen im Ergebnis oder im Protokoll', async () => {
    const outputs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) => vi.spyOn(console, name))
    const stderr = `Operation returned a 401 status code. ${SECRET} https://nutzer:${SECRET}@dev.azure.com/`
    const results = [
      await client({ devops: { stderr, exitCode: 1 } }).project(connection, never()),
      await client({ devops: { stderr: SECRET, exitCode: 1 } }).project(connection, never()),
      await client({ devops: { stdout: `kein JSON ${SECRET}` } }).project(connection, never())
    ]
    expect(results).toEqual([{ reason: 'signed-out' }, { reason: 'unavailable' }, { reason: 'unavailable' }])
    expect(outputs.flatMap((spy) => spy.mock.calls)).toEqual([])
    for (const { args } of calls()) expect(args.join(' ')).not.toContain(SECRET)
  })

  it('über 32 MB Ausgabe gilt der Dienst als nicht erreichbar', async () => {
    const big = client({ devops: { bytes: 33 * 1024 * 1024 } })
    expect(await big.project(connection, never())).toEqual({ reason: 'unavailable' })
  })

  it('ein schon abgebrochener Aufruf startet nichts', async () => {
    expect(await client({}).project(connection, AbortSignal.abort())).toEqual({ reason: 'cancelled' })
    expect(calls()).toEqual([])
  })
})

describe('Work Items über az devops invoke (azure-devops/03)', () => {
  const bodies = () => (existsSync(join(home, 'bodys')) ? readdirSync(join(home, 'bodys')) : [])
  const invoke = (resource: string, ...rest: string[]) => [
    'devops',
    'invoke',
    '--org=https://dev.azure.com/nordlicht',
    '--area=wit',
    `--resource=${resource}`,
    '--route-parameters=project=Übersicht Süd',
    ...rest
  ]
  const end = ['--api-version=7.1', '--detect', 'false']
  const json = ['--output', 'json']
  /** Ein ganzer Aufruf von `workItemsBatch`; nur der Name der Datei ist jedes Mal neu. */
  const batch = (body: object) => ({
    args: [
      ...invoke('workItemsBatch'),
      ...end,
      '--http-method=POST',
      expect.stringMatching(/^--in-file=.*[\\/]bodys[\\/][\w-]+\.json$/),
      ...json
    ],
    body
  })
  const always = [
    'System.Title',
    'System.WorkItemType',
    'System.State',
    'System.Parent',
    'System.AssignedTo',
    'System.IterationPath',
    'System.AreaPath'
  ]

  it('liest die Zustände je Art', async () => {
    const value = [
      { name: 'Bug', color: 'x', states: [{ name: 'Done', color: 'x', category: 'Completed' }] },
      { name: 'Übersicht' }
    ]
    const azure = client({ workItemTypes: { stdout: JSON.stringify({ count: 2, value, continuation_token: null }) } })
    expect(await azure.workItemTypes(connection, never())).toEqual({
      value: [
        { name: 'Bug', states: [{ name: 'Done', category: 'Completed' }] },
        { name: 'Übersicht', states: [] }
      ]
    })
    expect(calls().map(({ args }) => args)).toEqual([[...invoke('workItemTypes'), ...end, ...json]])
  })

  it('fragt offene Nummern je Art ab; fremde Namen bleiben Text, der Body steht nur in der Datei', async () => {
    const azure = client({ wiql: { stdout: '{"workItems":[{"id":3,"url":"x"},{"id":9}]}' } })
    const types = [
      {
        name: "Bug' OR 1=1",
        states: [
          { name: 'Active', category: 'InProgress' },
          { name: 'Gelöst', category: 'Completed' },
          { name: '@geheim.txt', category: 'Removed' }
        ]
      },
      { name: 'Idee', states: [{ name: 'Neu', category: 'Proposed' }] }
    ]
    expect(await azure.openWorkItemIds(connection, types, 2001, never())).toEqual({ value: [3, 9] })
    const [call] = calls()
    const file = call?.args.find((arg) => arg.startsWith('--in-file='))
    expect(file).toContain(join(home, 'bodys'))
    expect(call?.args).toEqual([
      ...invoke('wiql', '--query-parameters=$top=2001'),
      ...end,
      '--http-method=POST',
      file,
      ...json
    ])
    expect(call?.body).toEqual({
      query:
        'SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project' +
        " AND ([System.WorkItemType] <> 'Bug'' OR 1=1' OR [System.State] NOT IN ('Gelöst', '@geheim.txt'))" +
        ' ORDER BY [System.Id]'
    })
    expect(bodies()).toEqual([])
  })

  it('liest ein Paket mit Feldern, Format und Anzeigename', async () => {
    const fields = { 'System.Title': 'Eins', 'System.WorkItemType': 'Bug', 'System.State': 'Active' }
    const azure = client({
      workItemsBatch: {
        items: [
          {
            id: 3,
            rev: 5,
            fields: {
              ...fields,
              'System.Parent': 1,
              'System.AssignedTo': { displayName: 'Kim Beispiel', uniqueName: 'kim@example.org' },
              'System.IterationPath': 'Süd\\Sprint 1',
              'System.AreaPath': 'Süd',
              'System.Description': '**a**',
              'Microsoft.VSTS.Common.AcceptanceCriteria': '<p>b</p>'
            },
            multilineFieldsFormat: { 'System.Description': 'Markdown' }
          },
          { id: 4, rev: 1, fields: { ...fields, 'System.AssignedTo': 'Kim Beispiel <kim@example.org>' } },
          { id: 5, rev: 1, fields }
        ]
      }
    })
    const answer = await azure.workItems(connection, [3, 4], ['description', 'criteria'], never())
    const same = { title: 'Eins', type: 'Bug', state: 'Active' }
    expect(answer).toEqual({
      value: [
        {
          ...same,
          id: 3,
          revision: 5,
          parent: 1,
          assigned: 'Kim Beispiel',
          iteration: 'Süd\\Sprint 1',
          area: 'Süd',
          texts: { description: { text: '**a**', format: 'markdown' }, criteria: { text: '<p>b</p>' } }
        },
        { ...same, id: 4, revision: 1, assigned: 'Kim Beispiel', texts: {} }
      ]
    })
    expect(calls().map(({ args, body }) => ({ args, body }))).toEqual([
      batch({
        ids: [3, 4],
        fields: [...always, 'System.Description', 'Microsoft.VSTS.Common.AcceptanceCriteria'],
        errorPolicy: 'fail'
      })
    ])
  })

  describe('mehrzeilige Felder (azure-devops/05)', () => {
    const named = (...names: string[]) => ({
      stdout: JSON.stringify({ count: names.length, value: names.map((referenceName) => ({ referenceName })) })
    })
    const scrum = [
      'System.Title',
      'System.Description',
      'Microsoft.VSTS.Common.AcceptanceCriteria',
      'Microsoft.VSTS.TCM.ReproSteps'
    ]

    it.each([
      ['alle', scrum, ['description', 'reproSteps', 'criteria']],
      ['ohne Repro Steps', scrum.slice(0, 3), ['description', 'criteria']],
      ['ohne Abnahmekriterien', ['System.Title', ...scrum.slice(3)], ['reproSteps']]
    ])('nennt, welche das Projekt hat: %s', async (_, names, fields) => {
      const azure = client({ fields: named(...names) })
      expect(await azure.workItemTextFields(connection, never())).toEqual({ value: fields })
      expect(calls().map(({ args }) => args)).toEqual([[...invoke('fields'), ...end, ...json]])
    })

    it('fragt nur nach den genannten und liest „Repro Steps“ mit Format', async () => {
      const fields = {
        'System.Title': 'Eins',
        'System.WorkItemType': 'Bug',
        'System.State': 'Active',
        'Microsoft.VSTS.TCM.ReproSteps': '1. Öffnen'
      }
      const format = { 'Microsoft.VSTS.TCM.ReproSteps': 'markdown' }
      const azure = client({ workItemsBatch: { items: [{ id: 3, rev: 5, fields, multilineFieldsFormat: format }] } })
      expect(await azure.workItems(connection, [3], ['reproSteps'], never())).toMatchObject({
        value: [{ texts: { reproSteps: { text: '1. Öffnen', format: 'markdown' } } }]
      })
      await azure.workItems(connection, [3], [], never())
      const asked = calls().map(({ body }) =>
        ((body?.['fields'] ?? []) as string[]).filter((name) => !name.startsWith('System.'))
      )
      expect(asked).toEqual([['Microsoft.VSTS.TCM.ReproSteps'], []])
    })

    it('eine Liste ohne den Titel ist keine: Sonst fehlten still alle Texte', async () => {
      const azure = client({ fields: named() })
      expect(await azure.workItemTextFields(connection, never())).toEqual({ reason: 'unavailable' })
    })
  })

  it('liest, wo Work Items stehen; weggelassene fehlen in der Antwort, ob als `null` oder gar nicht', async () => {
    const fields = { 'System.TeamProject': 'Süd', 'System.WorkItemType': 'Bug', 'System.State': 'Done' }
    const azure = client({
      workItemsBatch: {
        items: [
          { id: 3, rev: 5, fields },
          { id: 5, rev: 1, fields: {} }
        ]
      }
    })
    expect(await azure.workItemStandings(connection, [3, 4, 5], never())).toEqual({
      value: [
        { id: 3, revision: 5, project: 'Süd', type: 'Bug', state: 'Done' },
        { id: 5, revision: 1 }
      ]
    })
    expect(calls().map(({ args, body }) => ({ args, body }))).toEqual([
      batch({
        ids: [3, 4, 5],
        fields: ['System.TeamProject', 'System.WorkItemType', 'System.State'],
        errorPolicy: 'omit'
      })
    ])
    const shorter = client({ workItemsBatch: { stdout: JSON.stringify({ count: 0, value: [] }) } })
    expect(await shorter.workItemStandings(connection, [4], never())).toEqual({ value: [] })
  })

  it('der Body verschwindet auch nach Fehler, Abbruch und Zeitgrenze', async () => {
    const failing = client({ wiql: { stderr: 'TF400813: x', exitCode: 1 } })
    expect(await failing.openWorkItemIds(connection, [], 10, never())).toEqual({ reason: 'signed-out' })
    expect(bodies()).toEqual([])

    const controller = new AbortController()
    const running = client({ wiql: { hang: true } }).openWorkItemIds(connection, [], 10, controller.signal)
    await vi.waitFor(() => expect(existsSync(join(home, 'child.pid'))).toBe(true), { timeout: 30_000 })
    expect(bodies()).toHaveLength(1)
    controller.abort()
    expect(await running).toEqual({ reason: 'cancelled' })
    expect(bodies()).toEqual([])

    const slow = client({ wiql: { hang: true } }, { timeoutMs: 3_000 })
    expect(await slow.openWorkItemIds(connection, [], 10, never())).toEqual({ reason: 'timeout' })
    expect(bodies()).toEqual([])
  })

  it('räumt weg, was ein Absturz liegen ließ', async () => {
    mkdirSync(join(home, 'bodys'))
    writeFileSync(join(home, 'bodys', 'alt.json'), '{}')
    await client({ wiql: { stdout: '{"workItems":[]}' } }).openWorkItemIds(connection, [], 10, never())
    expect(bodies()).toEqual([])
  })

  it('ohne Datei für den Body startet az nicht', async () => {
    writeFileSync(join(home, 'belegt'), '')
    const azure = client({}, { bodyFolder: join(home, 'belegt', 'darin') })
    expect(await azure.openWorkItemIds(connection, [], 10, never())).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })

  it('kein Aufruf mit einem Projekt, das auf eine Datei zeigt', async () => {
    const azure = client({})
    const evil = { ...connection, project: '@geheim.txt' }
    expect(await azure.workItemTypes(evil, never())).toEqual({ reason: 'unavailable' })
    expect(await azure.openWorkItemIds(evil, [], 10, never())).toEqual({ reason: 'unavailable' })
    expect(await azure.workItems(evil, [1], [], never())).toEqual({ reason: 'unavailable' })
    expect(await azure.workItemTextFields(evil, never())).toEqual({ reason: 'unavailable' })
    expect(await azure.workItemStandings(evil, [1], never())).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })

  it('eine Antwort in anderer Form ist kein leerer Stand', async () => {
    const azure = client({
      workItemTypes: { stdout: '' },
      wiql: { stdout: '{}' },
      workItemsBatch: { stdout: '{"value":[{"id":3}]}' }
    })
    expect(await azure.workItemTypes(connection, never())).toEqual({ reason: 'unavailable' })
    expect(await azure.openWorkItemIds(connection, [], 10, never())).toEqual({ reason: 'unavailable' })
    expect(await azure.workItems(connection, [3], [], never())).toEqual({ reason: 'unavailable' })
    const odd = client({ workItemsBatch: { stdout: '{"value":[{"state":"Done"}]}' } })
    expect(await odd.workItemStandings(connection, [3], never())).toEqual({ reason: 'unavailable' })
  })
})
