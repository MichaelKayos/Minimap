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
import { fromTemplate } from './from-template.testutil'

// Die Herkunft persönlicher Boards (whiteboards/07): Ein relativer Bezug gilt nur im Projekt, aus dem er stammt.
let directory: string
let projectA: AbsolutePath
let projectB: AbsolutePath
let profileFolder: string

const personal = { scope: 'personal' as const }
const at = (environment: AbsolutePath) => ({ scope: 'project' as const, environment })
const personalIndex = () => join(profileFolder, 'whiteboards-personal.json')
const personalFile = (name: string) => join(profileFolder, 'whiteboards', `${name}.canvas`)

const boardText = JSON.stringify({
  nodes: [{ id: 'n1', type: 'file', file: 'docs/plan.md', x: 0, y: 0, width: 200, height: 80 }],
  edges: []
})

function setup() {
  const appData = createAppData((file) => join(profileFolder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  let next = 0
  return createWhiteboardLibrary({
    files: environmentFiles,
    stored: jsonWhiteboards(appData),
    profile: { folder: absolutePath(profileFolder), boards: absolutePath(join(profileFolder, 'whiteboards')) },
    newId: () => `t${++next}`
  })
}
type Library = ReturnType<typeof setup>
type Place = ReturnType<typeof at> | typeof personal

/** Kopiert `path` von `from` nach `to` unter `name`; die Antwort der Vorschau. */
async function copy(library: Library, from: Place, to: Place, path: string, name: string) {
  const request = { from, to, source: { id: path, path: entryPath(path) } }
  const preview = await library.transferPreview(request)
  if (!('ok' in preview)) throw new Error(`Vorschau gescheitert: ${preview.reason}`)
  const choice = { name, hash: preview.hash, group: undefined, move: false }
  expect(await library.transfer(request, choice)).toMatchObject({ ok: true })
  return preview
}

/** Schreibt den Inhalt eines persönlichen Boards über den Weg des Editors. */
async function draw(library: Library, name: string): Promise<void> {
  const path = entryPath(`${name}.canvas`)
  const read = await library.read(personal, path)
  if (read.kind !== 'text') throw new Error('Board nicht lesbar')
  await library.save(personal, { path, baseHash: read.hash, text: boardText, create: false })
}

async function textsUnder(folder: string): Promise<string> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile())
  return (await Promise.all(files.map((entry) => readFile(join(entry.parentPath, entry.name), 'utf8')))).join('\n')
}

const replaced = [{ id: 'n1', kind: 'file', label: 'plan.md' }]

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-herkunft-')))
  projectA = absolutePath(join(directory, 'projekt-a'))
  projectB = absolutePath(join(directory, 'projekt-b'))
  profileFolder = join(directory, 'profil')
  mkdirSync(join(profileFolder, 'whiteboards'), { recursive: true })
  for (const project of [projectA, projectB]) {
    await mkdir(join(project, 'docs'), { recursive: true })
    await writeFile(join(project, 'docs', 'plan.md'), `# ${project}\n`)
  }
  await writeFile(join(projectA, 'plan.canvas'), boardText)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Herkunft eines persönlichen Boards', () => {
  it('zeigt über Persönlich in einem anderen Projekt einen Platzhalter, im eigenen bleibt der Bezug', async () => {
    const library = setup()
    expect((await copy(library, at(projectA), personal, 'plan.canvas', 'Plan')).replaced).toEqual([])

    const other = await copy(library, personal, at(projectB), 'Plan.canvas', 'Plan')
    expect(other.replaced).toEqual(replaced)
    expect(other.text).not.toContain('plan.md')
    expect(await readFile(join(projectB, 'Whiteboards/Plan.canvas'), 'utf8')).not.toContain('plan.md')

    const own = await copy(library, personal, at(projectA), 'Plan.canvas', 'Plan')
    expect(own.replaced).toEqual([])
    expect(own.text).toContain('docs/plan.md')
  })

  it('steht nur im persönlichen Index, nie in einer Projekt- oder Boarddatei', async () => {
    const library = setup()
    await copy(library, at(projectA), personal, 'plan.canvas', 'Plan')
    await library.createGroup(at(projectB), { name: 'Produkt' })
    await copy(library, personal, at(projectB), 'Plan.canvas', 'Plan')

    const index = JSON.parse(await readFile(personalIndex(), 'utf8')) as { boards: Record<string, unknown> }
    expect(index.boards).toEqual({ 'Plan.canvas': { path: 'Plan.canvas', origin: projectA } })
    const others = (await textsUnder(projectB)) + (await readFile(personalFile('Plan'), 'utf8'))
    expect(others).not.toContain('origin')
    expect(others).not.toContain('projekt-a')
    expect(JSON.stringify(await library.library(personal))).not.toContain('projekt-a')
  })

  it('merkt sich ein neues Board aus dem Fenster, in dem es entsteht; Gruppe und Archiv lassen sie stehen', async () => {
    const library = setup()
    await library.create(personal, 'Idee', projectA)
    await draw(library, 'Idee')
    const board = { id: 'Idee.canvas', path: entryPath('Idee.canvas') }
    await library.createGroup(personal, { name: 'Ideen' })
    await library.setBoardGroup(personal, board, 't1')
    await library.setArchived(personal, board, true)

    expect((await copy(library, personal, at(projectB), 'Idee.canvas', 'Idee')).replaced).toEqual(replaced)
    expect((await copy(library, personal, at(projectA), 'Idee.canvas', 'Idee')).replaced).toEqual([])
  })

  it('geht über eine persönliche Vorlage auf das neue Board über', async () => {
    const library = setup()
    await copy(library, at(projectA), personal, 'plan.canvas', 'Plan')
    const source = { source: entryPath('Plan.canvas'), name: 'Retro', environment: projectB }
    expect(await library.saveTemplate(personal, source)).toEqual({ ok: true, id: 't1' })
    await fromTemplate(library, personal, 'Neu', { id: 't1', environment: projectB })

    expect((await copy(library, personal, at(projectB), 'Neu.canvas', 'Neu')).replaced).toEqual(replaced)
    expect((await copy(library, personal, at(projectA), 'Neu.canvas', 'Neu')).replaced).toEqual([])
    expect(JSON.stringify(await library.library(personal))).not.toContain('projekt-a')
  })
})

describe('Ältere und fremde Einträge im persönlichen Index', () => {
  it.each([
    ['ohne Eintrag', undefined],
    ['ohne Herkunft', { path: 'Alt.canvas', farbe: 'rot' }],
    ['mit unlesbarer Herkunft', { path: 'Alt.canvas', farbe: 'rot', origin: 7 }]
  ])('ein Board %s bleibt lesbar, sein Bezug wird ein Platzhalter', async (_case, entry) => {
    await writeFile(personalFile('Alt'), boardText)
    const raw = { version: 1, zukunft: { bleibt: true }, ...(entry && { boards: { alt: entry } }) }
    await writeFile(personalIndex(), JSON.stringify(raw))
    const library = setup()

    expect((await library.library(personal)).boards.map((board) => board.id)).toEqual([entry ? 'alt' : 'Alt.canvas'])
    expect((await copy(library, personal, at(projectA), 'Alt.canvas', 'Alt')).replaced).toEqual(replaced)

    await library.create(personal, 'Neu', projectA)
    const index = JSON.parse(await readFile(personalIndex(), 'utf8')) as Record<string, unknown>
    expect(index['zukunft']).toEqual({ bleibt: true })
    expect(index['boards']).toEqual({
      ...(entry && { alt: entry }),
      'Neu.canvas': { path: 'Neu.canvas', origin: projectA }
    })
  })

  it('lässt sich der Index nicht ändern, entsteht die Kopie trotzdem, dann ohne Herkunft', async () => {
    await writeFile(personalIndex(), JSON.stringify({ version: 99 }))
    const library = setup()
    await copy(library, at(projectA), personal, 'plan.canvas', 'Plan')
    expect((await copy(library, personal, at(projectA), 'Plan.canvas', 'Zurück')).replaced).toEqual(replaced)
  })
})
