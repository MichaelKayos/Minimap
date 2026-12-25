import { mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'

// Zwei Profile, die dasselbe Projekt lesen (wie nach einem Git-Abgleich), mit echten Dateizugriffen.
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
  return { folder, appData, library }
}

const emptyBoard = `${JSON.stringify({ nodes: [], edges: [] }, null, 2)}\n`
const projectPlace = () => ({ scope: 'project' as const, environment: project })
const indexFile = () => join(project, '.minimap/whiteboards/index.json')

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
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-gruppen-')))
  project = absolutePath(join(directory, 'projekt'))
  await mkdir(join(project, 'docs'), { recursive: true })
  await writeFile(join(project, 'docs', 'plan.canvas'), emptyBoard)
  await writeFile(join(project, 'docs', 'alt.canvas'), emptyBoard)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Gruppen der Whiteboards im Projekt', () => {
  it('teilt Gruppenbaum und Zuordnungen über den Projektindex mit einem zweiten Profil', async () => {
    const first = profile('p1')
    const second = profile('p2')
    const top = await first.library.createGroup(projectPlace(), { name: 'Produkt' })
    const sub = await first.library.createGroup(projectPlace(), { name: 'Konzeption', parent: 'p1-g1' })
    const assigned = await first.library.setBoardGroup(
      projectPlace(),
      { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') },
      'p1-g2'
    )

    expect([top, sub, assigned]).toEqual([
      { ok: true, id: 'p1-g1' },
      { ok: true, id: 'p1-g2' },
      { ok: true, id: 'docs/plan.canvas' }
    ])
    const shared = await second.library.library(projectPlace())
    expect(shared.groups).toEqual([
      { id: 'p1-g1', name: 'Produkt' },
      { id: 'p1-g2', name: 'Konzeption', parent: 'p1-g1' }
    ])
    expect(shared.boards.find((board) => board.path === 'docs/plan.canvas')).toMatchObject({
      id: 'docs/plan.canvas',
      group: 'p1-g2'
    })
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(emptyBoard)
  })

  it('löst eine Gruppe auf, ohne Boards oder Dateien zu verlieren', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.createGroup(projectPlace(), { name: 'Konzeption', parent: 'p1-g1' })
    await library.setBoardGroup(projectPlace(), { id: 'docs/alt.canvas', path: entryPath('docs/alt.canvas') }, 'p1-g1')
    const before = await filesUnder(join(project, 'docs'))

    expect(await library.dissolveGroup(projectPlace(), 'p1-g1')).toEqual({ ok: true, id: 'p1-g1' })
    const after = await library.library(projectPlace())

    expect(after.groups).toEqual([{ id: 'p1-g2', name: 'Konzeption' }])
    expect(after.boards.map((board) => [board.id, board.group])).toEqual([
      ['docs/alt.canvas', undefined],
      ['docs/plan.canvas', undefined]
    ])
    expect(await filesUnder(join(project, 'docs'))).toEqual(before)
  })

  it('weist ein Verschieben unter einen eigenen Nachfahren und eine verschwundene Gruppe ab', async () => {
    const { library } = profile('p1')
    await library.createGroup(projectPlace(), { name: 'Produkt' })
    await library.createGroup(projectPlace(), { name: 'Konzeption', parent: 'p1-g1' })
    const before = await readFile(indexFile(), 'utf8')

    expect(await library.updateGroup(projectPlace(), 'p1-g1', { name: 'Produkt', parent: 'p1-g2' })).toEqual({
      refused: 'loop'
    })
    expect(
      await library.setBoardGroup(projectPlace(), { id: 'x', path: entryPath('docs/plan.canvas') }, 'weg')
    ).toEqual({ refused: 'gone' })
    expect(await library.createGroup(projectPlace(), { name: 'produkt' })).toEqual({ refused: 'taken' })
    expect(await readFile(indexFile(), 'utf8')).toBe(before)
  })

  it('ändert einen unlesbaren oder neueren Index nicht', async () => {
    const { library } = profile('p1')
    await mkdir(join(project, '.minimap/whiteboards'), { recursive: true })
    const conflict = '<<<<<<< HEAD\n{"groups":{}}\n=======\n{}\n>>>>>>> main\n'
    await writeFile(indexFile(), conflict)

    expect(await library.createGroup(projectPlace(), { name: 'Produkt' })).toEqual({
      reason: 'read-only',
      entry: '.minimap/whiteboards/index.json'
    })
    await writeFile(indexFile(), JSON.stringify({ version: 2, groups: { g: { name: 'Neu' } } }))
    expect(await library.dissolveGroup(projectPlace(), 'g')).toMatchObject({ reason: 'read-only' })
  })
})

describe('Persönliche Gruppen', () => {
  it('bleiben im Profil und gelangen nicht ins Projekt', async () => {
    const { library, folder } = profile('p1')
    await library.createGroup({ scope: 'personal' }, { name: 'Ideen' })
    await library.updateGroup({ scope: 'personal' }, 'p1-g1', { name: 'Einfälle' })

    expect((await library.library({ scope: 'personal' })).groups).toEqual([{ id: 'p1-g1', name: 'Einfälle' }])
    expect(await readFile(join(folder, 'whiteboards-personal.json'), 'utf8')).toContain('Einfälle')
    expect(Object.keys(await filesUnder(project))).toEqual(['docs/alt.canvas', 'docs/plan.canvas'])
  })
})
