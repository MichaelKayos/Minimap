import { describe, expect, it } from 'vitest'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { absolutePath, entryPath } from '@src/shared/brands'
import { fakeAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fromTemplate } from './from-template.testutil'

// Neue Projektboards liegen am Speicherort aus ENVIRONMENT.md (whiteboards, gemeinsames-system.md, Entscheidung 1).

const environment = absolutePath('/projekt')
const place = { scope: 'project', environment } as const
const at = (folder: string) => `---\nversion: 1\nwhiteboards: ${folder}\n---\n`
const EMPTY = '{"nodes":[],"edges":[]}'
const RETRO = '.minimap/whiteboards/templates/Retro.canvas'
const INDEX = JSON.stringify({ version: 1, templates: { t1: { name: 'Retro', path: RETRO } } })

function setUp(
  entries: Record<string, string>,
  change: (files: EnvironmentFiles) => Partial<EnvironmentFiles> = () => ({})
) {
  const memory = memoryFiles({
    'docs/plan.canvas': EMPTY,
    [RETRO]: EMPTY,
    '.minimap/whiteboards/index.json': INDEX,
    ...entries
  })
  const files = { ...memory, ...change(memory) }
  const profile = absolutePath('/profil')
  const library = createWhiteboardLibrary({
    files,
    stored: jsonWhiteboards(fakeAppData()),
    profile: { folder: profile, boards: absolutePath('/profil/whiteboards') }
  })
  const paths = async () => (await library.library(place)).boards.map(({ path }) => path)
  return { memory, library, paths }
}

describe('Speicherort neuer Projektboards', () => {
  it('Anlegen und Anlegen aus einer Vorlage nehmen den Ordner aus ENVIRONMENT.md, die Bibliothek nennt ihn', async () => {
    const { library, paths } = setUp({ 'ENVIRONMENT.md': at('docs/Skizzen/') })
    expect((await library.library(place)).folder).toBe('docs/Skizzen')
    expect(await library.create(place, 'Neu')).toMatchObject({ board: { path: 'docs/Skizzen/Neu.canvas' } })
    expect(await fromTemplate(library, place, 'Kopie', { id: 't1', environment })).toMatchObject({
      board: { path: 'docs/Skizzen/Kopie.canvas' }
    })
    expect(await paths()).toEqual(['docs/Skizzen/Kopie.canvas', 'docs/Skizzen/Neu.canvas', 'docs/plan.canvas'])
  })

  it('ein vergebener Name bleibt ein Problem, auch anders geschrieben', async () => {
    const { library, memory } = setUp({ 'Whiteboards/plan.canvas': 'eigen' })
    expect(await library.create(place, 'Plan')).toEqual({ reason: 'exists', entry: 'Whiteboards/Plan.canvas' })
    expect([...memory.contents().keys()].filter((path) => path.startsWith('Whiteboards/'))).toEqual([
      'Whiteboards/plan.canvas'
    ])
  })

  it('früher unter .minimap/whiteboards angelegte Boards bleiben zu finden, zu öffnen und zu speichern', async () => {
    const old = entryPath('.minimap/whiteboards/Alt.canvas')
    const { library, paths } = setUp({ [old]: EMPTY })
    expect(await paths()).toEqual([old, 'docs/plan.canvas'])
    const read = await library.read(place, old)
    if (read.kind !== 'text') throw new Error('nicht lesbar')
    expect(await library.save(place, { path: old, baseHash: read.hash, text: '{}', create: false })).toMatchObject({
      kind: 'saved'
    })
  })

  it.each([
    '.skizzen',
    '.minimap/whiteboards/templates',
    '.minimap/whiteboards/templates/meine',
    '.minimap/whiteboards'
  ])('ein am Speicherort „%s“ angelegtes Board steht in der Bibliothek, die Vorlage bleibt eine', async (folder) => {
    const { library, paths } = setUp({ 'ENVIRONMENT.md': at(folder) })
    expect(await library.create(place, 'Neu')).toMatchObject({ board: { path: `${folder}/Neu.canvas` } })
    expect(await paths()).toEqual([`${folder}/Neu.canvas`, 'docs/plan.canvas'])
    expect((await library.library(place)).templates).toMatchObject([{ path: RETRO }])
  })

  it('lässt sich ENVIRONMENT.md nicht lesen, scheitert Anlegen mit Grund; die Bibliothek zeigt weiter, was es gibt', async () => {
    const { library, memory, paths } = setUp({ 'ENVIRONMENT.md': at('docs') }, (files) => ({
      readText: (root, path, options) =>
        path === 'ENVIRONMENT.md' ? Promise.resolve({ reason: 'failed' }) : files.readText(root, path, options)
    }))
    const before = [...memory.contents().keys()]
    const refused = { reason: 'failed', entry: 'ENVIRONMENT.md' }
    const template = { id: 't1', environment }
    expect(await library.create(place, 'Neu')).toEqual(refused)
    expect(await fromTemplate(library, place, 'Neu', template)).toEqual(refused)
    expect(await library.previewFromTemplate(place, template)).toEqual(refused)
    const request = {
      from: { scope: 'personal' },
      to: place,
      source: { id: 'a', path: entryPath('docs/plan.canvas') }
    } as const
    expect(await library.transferPreview(request)).toEqual({ reason: 'failed' })
    expect(await library.transfer(request, { name: 'Neu', hash: '', group: undefined, move: true })).toEqual({
      reason: 'failed'
    })
    expect([...memory.contents().keys()]).toEqual(before)
    expect(await paths()).toEqual(['docs/plan.canvas'])
    expect(await library.library(place)).not.toHaveProperty('folder')
  })
})
