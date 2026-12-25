import { beforeEach, describe, expect, it } from 'vitest'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fromTemplate } from './from-template.testutil'

// Ein neues Board an einem Pfad, unter dem der Index noch ein gelöschtes führt.
const place = { scope: 'project', environment: absolutePath('/projekt') } as const
const INDEX = '.minimap/whiteboards/index.json'
const empty = '{"nodes":[],"edges":[]}'
const index = {
  version: 1,
  boards: { alt: { path: 'Whiteboards/Plan.canvas', archived: true, group: 'g1' }, b: { path: 'b.canvas' } },
  groups: { g1: { name: 'Ideen' } },
  templates: { t1: { name: 'Retro', path: '.minimap/whiteboards/templates/Retro.canvas' } }
}

function setUp(stored: object = index) {
  const files = memoryFiles({
    [INDEX]: JSON.stringify(stored),
    '.minimap/whiteboards/templates/Retro.canvas': empty,
    'b.canvas': empty
  })
  const library = createWhiteboardLibrary({
    files,
    stored: jsonWhiteboards(memoryAppData().appData),
    profile: { folder: absolutePath('/profil'), boards: absolutePath('/profil/whiteboards') }
  })
  library.setView(place, 'all', { pinned: ['alt', 'b'], order: ['b', 'alt', 'Whiteboards/Plan.canvas'] })
  return { files, library }
}

const ways = {
  leer: (library: ReturnType<typeof setUp>['library']) => library.create(place, 'Plan'),
  'aus einer Vorlage': (library: ReturnType<typeof setUp>['library']) =>
    fromTemplate(library, place, 'Plan', { id: 't1', environment: place.environment })
}

describe.each(Object.entries(ways))('Ein neues Board (%s) am Pfad eines gelöschten', (_way, create) => {
  let app: ReturnType<typeof setUp>
  beforeEach(() => void (app = setUp()))

  it('erbt weder Gruppe noch Archiv, Anheftung, Platz oder ID', async () => {
    const path = entryPath('Whiteboards/Plan.canvas')
    expect(await create(app.library)).toEqual({ board: { id: path, path, name: 'Plan', archived: false } })
    const { boards, views } = await app.library.library(place)
    expect(boards.find((board) => board.path === path)).toEqual({ id: path, path, name: 'Plan', archived: false })
    expect(views).toEqual({ all: { pinned: ['b'], order: ['b'] } })
  })

  it('lässt sich der Index nicht ändern, nennt die Antwort das Board, wie die Bibliothek es führt', async () => {
    app = setUp({ ...index, version: 99 })
    const made = await create(app.library)
    const { boards } = await app.library.library(place)
    expect(made).toEqual({ board: boards.find((board) => board.path === 'Whiteboards/Plan.canvas') })
    expect(made).toMatchObject({ board: { id: 'alt', archived: true, group: 'g1' } })
  })
})

it('ohne alten Eintrag schreibt das Anlegen keinen Index', async () => {
  const { files, library } = setUp()
  const before = files.contents().get(INDEX)
  await library.create(place, 'Neu')
  expect(files.contents().get(INDEX)).toBe(before)
})
