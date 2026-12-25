import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { absolutePath, entryPath } from '@src/shared/brands'
import { whiteboardLocation } from '@src/main/whiteboards'
import { fakeAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'

let root: string
beforeEach(async () => void (root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-boards-')))))
afterEach(() => rm(root, { recursive: true, force: true }))

it('ein neues Board bleibt in seiner Gruppe, auch wenn ENVIRONMENT.md den Ordner anders schreibt als die Platte', async () => {
  await mkdir(join(root, 'Skizzen'))
  await writeFile(join(root, 'ENVIRONMENT.md'), '---\nversion: 1\nwhiteboards: skizzen\n---\n')
  const place = { scope: 'project', environment: absolutePath(root) } as const
  const library = createWhiteboardLibrary({
    files: environmentFiles,
    stored: jsonWhiteboards(fakeAppData()),
    profile: { folder: absolutePath(join(root, 'profil')), boards: absolutePath(join(root, 'profil', 'whiteboards')) },
    newId: () => 'g1'
  })
  await library.createGroup(place, { name: 'Ideen' })
  const made = await library.create(place, 'Neu')
  if (!('board' in made)) throw new Error(made.reason)
  await library.setBoardGroup(place, { id: made.board.id, path: entryPath(made.board.path) }, 'g1')
  expect((await library.library(place)).boards).toMatchObject([{ path: 'Skizzen/Neu.canvas', group: 'g1' }])
})

it('ein zerlegt geschriebener Speicherort ist derselbe Ordner (macOS legt Umlaute so ab)', async () => {
  const files = memoryFiles({
    'ENVIRONMENT.md': `---\nversion: 1\nwhiteboards: ${'entwürfe'.normalize('NFC')}\n---\n`,
    [`${'Entwürfe'.normalize('NFD')}/a.canvas`]: '{}'
  })
  expect(await whiteboardLocation(files, absolutePath('/projekt'))).toBe('Entwürfe'.normalize('NFD'))
})
