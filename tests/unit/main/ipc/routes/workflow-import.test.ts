import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
/**
 * Routen von „Anforderungen importieren“ (workflow-board/60) auf dem echten
 * Router: Quelle im Speicher (`memoryMarkdownSource`), Basisordner echt im
 * Temp-Ordner, Konfiguration lokal oder in `.minimap/workflow.json`.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nodeMarkdownSource } from '@src/main/adapters/node-files/markdown-source'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeWorkflowImport } from '@src/main/ipc/routes/workflow-import'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { MarkdownSource } from '@src/main/ports/markdown-source'
import { createSerially } from '@src/main/workflow/board'
import { workflowConfig } from '@src/main/workflow/config-store'
import { MAX_EPIC_DESCRIPTION, MAX_EPICS } from '@src/shared/workflow/config'
import { MAX_IMPORT_VALUES } from '@src/shared/workflow/import/mapping'
import { createWorkflowReader } from '@src/main/workflow/read'
import type { AbsolutePath } from '@src/shared/brands'
import { APP_FILES } from '@src/main/ports/app-data'
import { workflowImport } from '@src/shared/contract/workflow-import'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { memoryMarkdownSource } from '@tests/fakes/markdown-source'
import { memoryImportPlanner } from '@tests/fakes/import-planner'
import { routeHarness } from '@tests/support/route-harness'
import { fixtureFiles } from '../../../shared/workflow/import/fixture-files.testutil'
import { environment, temp, useWorkflowEnvironment } from '../../workflow/workflow.testutil'

useWorkflowEnvironment()

const tree = Object.fromEntries(fixtureFiles.map(({ path, text }) => [`/quelle/${path}`, text]))

function setup(
  chosen: () => string | null = () => '/quelle',
  markdownSource: MarkdownSource = memoryMarkdownSource(tree),
  importPlanner = memoryImportPlanner()
) {
  const { appData } = memoryAppData()
  const watch = { showWorkflow: vi.fn(), refreshWorkflow: vi.fn() }
  const page = fakePage(1)
  let path: AbsolutePath = environment
  const route = routeHarness((router) =>
    routeWorkflowImport(router, {
      markdownSource,
      importPlanner,
      system: { dialog: { chooseFolder: async () => chosen() } },
      files: environmentFiles,
      board: { state: { readWorkflow: createWorkflowReader(), serially: createSerially() }, watch } as never,
      reviewProfile: jsonReviews(appData),
      boardConfig: jsonBoardConfig(appData),
      appFiles: { file: (...parts: string[]) => join(environment, '..', 'profil', ...parts) as AbsolutePath },
      registry: { environmentOf: () => ({ path, name: 'env' }), environmentPages: () => [] } as never,
      log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
      scopes: createConnectionScopes(() => {}),
      platform: { id: process.platform === 'win32' ? 'win32' : 'linux' }
    })
  )
  return {
    route,
    page,
    source: markdownSource as ReturnType<typeof memoryMarkdownSource>,
    appData,
    watch,
    importPlanner,
    moveTo: (next: AbsolutePath) => void (path = next)
  }
}

/** Alle Dateien unter `folder` mit ihrem Inhalt. */
async function snapshot(folder: string): Promise<Record<string, string>> {
  const names = await readdir(folder, { recursive: true, withFileTypes: true })
  const files = names.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
  const texts = await Promise.all(files.map(async (file) => [relative(folder, file), await readFile(file, 'base64')]))
  return Object.fromEntries(texts)
}

async function chosen(s: ReturnType<typeof setup>) {
  const result = await s.route.call(workflowImport.choose, undefined, s.page)
  if ('reason' in result) throw new Error(result.reason)
  return result
}

// Schreibt rund 40 Dateien echt auf die Platte: unter Last länger als die 5 s der Vorgabe.
describe('workflow-import', { timeout: 30_000 }, () => {
  beforeEach(() => vi.clearAllMocks())

  it('choose liest die Quelle, gibt Token, Namen, Übersicht und Vorbelegung, nie einen Pfad', async () => {
    const s = setup()
    const result = await chosen(s)
    expect(result).toMatchObject({ name: 'quelle', files: 39, skipped: [] })
    expect(result.token).toMatch(/^[0-9a-f-]{36}$/)
    expect(result.survey.withoutType).toBe(3)
    expect(result.mapping.types['Epic']).toEqual({ level: 'epic' })
    expect(JSON.stringify(result)).not.toContain('/quelle/')
  })

  it('abgebrochen, keine Markdown-Datei oder Basisordner in der Quelle: ein Grund, kein Token', async () => {
    expect(await setup(() => null).route.call(workflowImport.choose, undefined, fakePage(1))).toEqual({
      reason: 'cancelled'
    })
    expect(await setup(() => '/leer').route.call(workflowImport.choose, undefined, fakePage(1))).toEqual({
      reason: 'missing'
    })
    for (const inside of [environment, join(environment, '.scratch'), join(environment, '..')]) {
      expect(await setup(() => inside).route.call(workflowImport.choose, undefined, fakePage(1))).toEqual({
        reason: 'overlaps'
      })
    }
  })

  it('run prüft die Überschneidung erneut: zeigt die Quelle inzwischen in den Basisordner, schreibt er nichts', async () => {
    const links: Record<string, string | null> = {}
    const s = setup(undefined, memoryMarkdownSource(tree, links))
    const { token, mapping } = await chosen(s)
    links['/quelle'] = join(environment, '.scratch')
    expect(await s.route.call(workflowImport.run, { token, mapping }, s.page)).toEqual({ reason: 'overlaps' })
    links['/quelle'] = null
    expect(await s.route.call(workflowImport.run, { token, mapping }, s.page)).toEqual({ reason: 'failed' })
    expect(await readdir(environment)).toEqual(['.minimap'])
  })

  it('preview zählt, ohne zu schreiben; survey zählt mit anderen Feldern neu', async () => {
    const s = setup()
    const { token, mapping } = await chosen(s)
    const preview = await s.route.call(workflowImport.preview, { token, mapping }, s.page)
    expect(preview).toMatchObject({ epics: { fresh: 3, reused: 0 }, features: 7 })
    expect(await readdir(environment)).toEqual(['.minimap'])
    const fields = { ...mapping.fields, type: 'kind' }
    const again = await s.route.call(workflowImport.survey, { token, fields }, s.page)
    // 39 Dateien, zwei davon mit ungültiger Frontmatter.
    expect(again).toMatchObject({ survey: { withoutType: 37, types: [] } })
  })

  it('ein fremdes oder veraltetes Token gilt nicht, auch nicht nach dem Wechsel des Ordners im Fenster', async () => {
    const s = setup()
    const { token, mapping } = await chosen(s)
    expect(await s.route.call(workflowImport.preview, { token: 'x', mapping }, s.page)).toEqual({
      reason: 'unknown-token'
    })
    expect(await s.route.call(workflowImport.preview, { token, mapping }, fakePage(2))).toEqual({
      reason: 'unknown-token'
    })
    s.moveTo(join(environment, 'anders') as AbsolutePath)
    expect(await s.route.call(workflowImport.run, { token, mapping }, s.page)).toEqual({ reason: 'unknown-token' })
  })

  it('run schreibt, meldet Fortschritt an das Fenster, legt Epics lokal an und lässt die Quelle unverändert', async () => {
    const s = setup()
    const before = s.source.contents()
    const { token, mapping } = await chosen(s)
    const result = await s.route.call(workflowImport.run, { token, mapping }, s.page)
    if ('reason' in result) throw new Error(result.reason)
    expect(result.failed).toEqual([])
    expect(result.epics).toEqual(['ausleihe-digital', 'bestand-und-katalog', 'veranstaltungen'])
    const progress = s.page.send.mock.calls.filter(([channel]) => channel === workflowImport.progress.channel)
    expect(progress.at(-1)?.[1]).toEqual({ token, done: result.created.length, total: result.created.length })
    expect(workflowConfig(jsonBoardConfig(s.appData), environment, 'de').epics.map(({ id }) => id)).toEqual(
      result.epics
    )
    expect(s.watch.showWorkflow).toHaveBeenCalledWith(environment, '.scratch', s.page)
    expect(s.watch.refreshWorkflow).toHaveBeenCalledWith(s.page)
    expect(s.source.contents()).toEqual(before)

    // Ein zweiter Lauf derselben Quelle legt nichts an.
    const second = await s.route.call(workflowImport.run, { token, mapping }, s.page)
    expect(second).toEqual({ epics: [], created: [], failed: [] })
  })

  it('mit .minimap/workflow.json kommen die Epics in die Datei, die lokale Konfiguration bleibt', async () => {
    const repo = join(environment, '.minimap', 'workflow.json')
    await mkdir(join(environment, '.minimap'), { recursive: true })
    await writeFile(repo, JSON.stringify({ version: 1, root: '.scratch', epics: [{ id: 'alt', title: 'Alt' }] }))
    const s = setup()
    const { token, mapping } = await chosen(s)
    const result = await s.route.call(workflowImport.run, { token, mapping }, s.page)
    expect(result).toMatchObject({ failed: [] })
    const written = JSON.parse(await readFile(repo, 'utf8')) as { epics: { id: string }[] }
    expect(written.epics.map(({ id }) => id)).toEqual([
      'alt',
      'ausleihe-digital',
      'bestand-und-katalog',
      'veranstaltungen'
    ])
    expect(s.appData.setKey).not.toHaveBeenCalled()
  })

  it('zwei Läufe zugleich: der zweite ist busy', async () => {
    const s = setup()
    const { token, mapping } = await chosen(s)
    const [one, two] = await Promise.all([
      s.route.call(workflowImport.run, { token, mapping }, s.page),
      s.route.call(workflowImport.run, { token, mapping }, s.page)
    ])
    expect([one, two].filter((result) => 'reason' in result)).toEqual([{ reason: 'busy' }])
  })

  it('je Umgebung nur ein Lauf: ein neu geladenes Fenster mit eigenem Token ist busy, solange der erste schreibt', async () => {
    const s = setup()
    const first = await chosen(s)
    const reloaded = fakePage(2)
    const second = await s.route.call(workflowImport.choose, undefined, reloaded)
    if ('reason' in second) throw new Error(second.reason)
    const [one, two] = await Promise.all([
      s.route.call(workflowImport.run, { token: first.token, mapping: first.mapping }, s.page),
      s.route.call(workflowImport.run, { token: second.token, mapping: second.mapping }, reloaded)
    ])
    expect([one, two].filter((result) => 'reason' in result)).toEqual([{ reason: 'busy' }])
  })

  it('eine echte Quelle auf der Platte bleibt Byte für Byte, wie sie war', async () => {
    const folder = join(temp, 'quelle')
    for (const { path, text } of fixtureFiles) {
      await mkdir(join(folder, dirname(path)), { recursive: true })
      await writeFile(join(folder, path), text)
    }
    const before = await snapshot(folder)
    const s = setup(() => folder, nodeMarkdownSource)
    const { token, mapping } = await chosen(s)
    const result = await s.route.call(workflowImport.run, { token, mapping }, s.page)
    expect(result).toMatchObject({ failed: [] })
    expect(await snapshot(folder)).toEqual(before)
  })

  it('eine lange Beschreibung kommt gekürzt in die Konfiguration, so wie sie sie liest', async () => {
    const long = 'Wort'.repeat(400)
    const source = memoryMarkdownSource({
      '/lang/Epic.md': `---\ntype: Epic\ndescription: "${long}"\n---\n`,
      '/lang/Feature.md': '---\ntype: Feature\nparent: "[[Epic]]"\n---\n'
    })
    const s = setup(() => '/lang', source)
    const { token, mapping } = await chosen(s)
    await s.route.call(
      workflowImport.run,
      { token, mapping: { ...mapping, types: { Epic: { level: 'epic' }, Feature: { level: 'feature' } } } },
      s.page
    )
    const [epic] = workflowConfig(jsonBoardConfig(s.appData), environment, 'de').epics
    expect(epic?.description).toHaveLength(MAX_EPIC_DESCRIPTION)
    expect(epic?.description).toBe(long.slice(0, MAX_EPIC_DESCRIPTION))
  })

  it('über MAX_EPICS: Vorschau zählt nur, was entsteht; die übrigen Epics stehen mit Grund im Ergebnis, ihre Features ohne epic', async () => {
    const s = setup()
    const full = Array.from({ length: MAX_EPICS - 1 }, (_, n) => ({ id: `alt-${n}`, title: `Alt ${n}` }))
    s.appData.setKey(APP_FILES.workflow, environment, { epics: full })
    vi.mocked(s.appData.setKey).mockClear()
    const { token, mapping } = await chosen(s)
    expect(await s.route.call(workflowImport.preview, { token, mapping }, s.page)).toMatchObject({
      epics: { fresh: 1, reused: 0 }
    })
    const result = await s.route.call(workflowImport.run, { token, mapping }, s.page)
    if ('reason' in result) throw new Error(result.reason)
    expect(result.epics).toEqual(['ausleihe-digital'])
    expect(result.failed.filter(({ reason }) => reason === 'too-many-epics').map(({ entry }) => entry)).toEqual([
      'Bestand und Katalog',
      'Veranstaltungen'
    ])
    const epics = workflowConfig(jsonBoardConfig(s.appData), environment, 'de').epics
    expect(epics).toHaveLength(MAX_EPICS)
    expect(epics.at(-1)?.id).toBe('ausleihe-digital')
    const specs = await Promise.all(
      result.created
        .filter((entry) => entry.endsWith('/spec.md'))
        .map((entry) => readFile(join(environment, entry), 'utf8'))
    )
    const epicLines = specs.flatMap((text) => text.split('\n').filter((line) => line.startsWith('epic:')))
    expect(new Set(epicLines)).toEqual(new Set(['epic: "ausleihe-digital"']))
  })

  it('release gibt die Texte der Quelle frei; das Token gilt danach nicht mehr', async () => {
    const s = setup()
    const { token, mapping } = await chosen(s)
    expect(s.importPlanner.opened).toBe(1)
    await s.route.call(workflowImport.release, { token: 'fremd' }, s.page)
    expect(s.importPlanner.opened).toBe(1)
    await s.route.call(workflowImport.release, { token }, s.page)
    expect(s.importPlanner.opened).toBe(0)
    expect(await s.route.call(workflowImport.preview, { token, mapping }, s.page)).toEqual({ reason: 'unknown-token' })
  })

  it('eine neue Wahl gibt die vorige Quelle frei', async () => {
    const s = setup()
    await chosen(s)
    await chosen(s)
    expect(s.importPlanner).toMatchObject({ opened: 1, released: 1 })
  })

  it('mehr Typwerte, als eine Zuordnung nimmt: too-many-values schon bei choose, die Quelle wird freigegeben', async () => {
    const many = Object.fromEntries(
      Array.from({ length: MAX_IMPORT_VALUES + 1 }, (_, n) => [`/viele/${n}.md`, `---\ntype: T${n}\n---\n`])
    )
    const s = setup(() => '/viele', memoryMarkdownSource(many))
    expect(await s.route.call(workflowImport.choose, undefined, s.page)).toEqual({ reason: 'too-many-values' })
    expect(s.importPlanner).toMatchObject({ opened: 0, released: 1 })
  })
})
