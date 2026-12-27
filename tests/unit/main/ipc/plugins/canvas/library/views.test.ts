import { mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { changeViews } from '@src/main/ipc/plugins/canvas/library/views'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'

// Anheften und Sortieren (whiteboards/05) mit echten Dateizugriffen und zwei Profilen.
let directory: string
let project: AbsolutePath

function profile(name: string) {
  const folder = join(directory, name)
  mkdirSync(folder, { recursive: true })
  const appData = createAppData((file) => join(folder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  let next = 0
  const library = createWhiteboardLibrary({
    files: environmentFiles,
    stored: jsonWhiteboards(appData),
    profile: { folder: absolutePath(folder), boards: absolutePath(join(folder, 'whiteboards')) },
    newId: () => `${name}-g${++next}`
  })
  return { folder, library }
}

const emptyBoard = `${JSON.stringify({ nodes: [], edges: [] }, null, 2)}\n`
const projectPlace = () => ({ scope: 'project' as const, environment: project })
const plan = { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }

async function filesUnder(folder: string): Promise<Record<string, string>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const out: Record<string, string> = {}
  for (const entry of entries.filter((item) => item.isFile())) {
    const path = join(entry.parentPath, entry.name)
    out[path.slice(folder.length + 1).replaceAll('\\', '/')] = await readFile(path, 'utf8')
  }
  return out
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-ansichten-')))
  project = absolutePath(join(directory, 'projekt'))
  await mkdir(join(project, 'docs'), { recursive: true })
  await writeFile(join(project, 'docs', 'plan.canvas'), emptyBoard)
  await writeFile(join(project, 'docs', 'alt.canvas'), emptyBoard)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Anheften und Reihenfolge der Whiteboards', () => {
  it('ändert nur das eigene Profil: Arbeitsbaum und zweites Profil bleiben unverändert', async () => {
    const first = profile('p1')
    const second = profile('p2')
    const before = await filesUnder(project)

    const view = { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas', 'docs/alt.canvas'] }
    expect(first.library.setView(projectPlace(), 'all', view)).toEqual({ ok: true })
    expect(first.library.setView({ scope: 'personal' }, 'ungrouped', { pinned: ['x.canvas'], order: [] })).toEqual({
      ok: true
    })

    expect(await filesUnder(project)).toEqual(before)
    expect((await first.library.library(projectPlace())).views).toEqual({ all: view })
    expect((await first.library.library({ scope: 'personal' })).views).toEqual({
      ungrouped: { pinned: ['x.canvas'], order: [] }
    })
    expect((await second.library.library(projectPlace())).views).toEqual({})
    expect((await second.library.library({ scope: 'personal' })).views).toEqual({})
  })

  it('hält die Ansichten je Umgebung und Ansicht getrennt und lässt leere weg', async () => {
    const { library, folder } = profile('p1')
    const other = absolutePath(join(directory, 'anderes'))
    library.setView(projectPlace(), 'all', { pinned: ['a'], order: [] })
    library.setView({ scope: 'project', environment: other }, 'all', { pinned: ['b'], order: [] })
    library.setView(projectPlace(), 'g1', { pinned: [], order: ['c', 'c'] })
    library.setView(projectPlace(), 'all', { pinned: [], order: [] })

    const saved = JSON.parse(await readFile(join(folder, 'whiteboard-views.json'), 'utf8'))
    expect(saved.project).toEqual({
      [project]: { g1: { pinned: [], order: ['c'] } },
      [other]: { all: { pinned: ['b'], order: [] } }
    })
  })

  it('lässt eine Datei einer neueren App stehen', () => {
    const { appData } = memoryAppData()
    const newer = { ...appData, update: () => ({ ok: false as const, reason: 'unsupported-version' as const }) }

    expect(changeViews(jsonWhiteboards(newer).views, { scope: 'personal' }, (views) => views)).toEqual({
      reason: 'read-only',
      entry: 'whiteboard-views.json'
    })
  })
})

describe('Gruppenwechsel und Priorisierung', () => {
  it('startet in der Zielgruppe ohne Pin, verlässt die alte Ansicht und behält „Alle Whiteboards“', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.createGroup(projectPlace(), { name: 'Technik' })
    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')
    const pinned = { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas', 'docs/alt.canvas'] }
    library.setView(projectPlace(), 'all', pinned)
    library.setView(projectPlace(), 'p1-g1', pinned)
    // Ein alter Pin im Ziel, etwa aus einer früheren Zuordnung, gilt nicht mehr.
    library.setView(projectPlace(), 'p1-g2', { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] })

    expect(await library.setBoardGroup(projectPlace(), plan, 'p1-g2')).toEqual({ ok: true, id: plan.id })

    expect((await library.library(projectPlace())).views).toEqual({
      all: pinned,
      'p1-g1': { pinned: [], order: ['docs/alt.canvas'] },
      'p1-g2': { pinned: [], order: ['docs/plan.canvas'] }
    })
  })

  it('behält Anheftung und Reihenfolge, wenn die Gruppe gleich bleibt', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')
    const view = { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] }
    library.setView(projectPlace(), 'p1-g1', view)

    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')

    expect((await library.library(projectPlace())).views).toEqual({ 'p1-g1': view })
  })

  it('behält Anheftung und Reihenfolge, wenn die Gruppe umbenannt und verschoben wird', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.createGroup(projectPlace(), { name: 'Technik' })
    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')
    const view = { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas', 'docs/alt.canvas'] }
    library.setView(projectPlace(), 'p1-g1', view)

    await library.updateGroup(projectPlace(), 'p1-g1', { name: 'Konzept' })
    await library.updateGroup(projectPlace(), 'p1-g1', { name: 'Konzept', parent: 'p1-g2' })

    const { groups, views, boards } = await library.library(projectPlace())
    expect(groups).toContainEqual({ id: 'p1-g1', name: 'Konzept', parent: 'p1-g2' })
    expect(views).toEqual({ 'p1-g1': view })
    expect(boards.find((board) => board.id === plan.id)?.group).toBe('p1-g1')
  })

  it('nimmt ein Board ohne Gruppe aus „Ohne Gruppe“, wenn es einer Gruppe zugeordnet wird', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    library.setView(projectPlace(), 'ungrouped', { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] })

    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')

    expect((await library.library(projectPlace())).views).toEqual({})
  })

  it('verwirft beim Auflösen die Ansicht der Gruppe; ihre Boards stehen ohne Pin in „Ohne Gruppe“', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.setBoardGroup(projectPlace(), plan, 'p1-g1')
    library.setView(projectPlace(), 'p1-g1', { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] })
    library.setView(projectPlace(), 'ungrouped', { pinned: ['docs/plan.canvas', 'docs/alt.canvas'], order: [] })
    library.setView(projectPlace(), 'all', { pinned: ['docs/plan.canvas'], order: [] })

    expect(await library.dissolveGroup(projectPlace(), 'p1-g1')).toEqual({ ok: true, id: 'p1-g1' })

    expect((await library.library(projectPlace())).views).toEqual({
      all: { pinned: ['docs/plan.canvas'], order: [] },
      ungrouped: { pinned: ['docs/alt.canvas'], order: [] }
    })
  })
})
