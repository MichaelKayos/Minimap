import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { PREVIEW_IMAGE_BYTES } from '@src/shared/explorer'
import { readDocumentImage } from '@src/main/explorer/document-image'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let root: string
let environment: AbsolutePath
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'
const read = (path: string) => readDocumentImage(environmentFiles, environment, entryPath(path))
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-doc-image-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(environment)
  await writeFile(join(environment, 'bild.svg'), svg)
  await writeFile(join(environment, 'falsch.png'), svg)
  await writeFile(join(environment, 'falsch.svg'), '<html></html>')
  await writeFile(join(environment, 'gross.png'), '')
  await truncate(join(environment, 'gross.png'), PREVIEW_IMAGE_BYTES + 1)
  await writeFile(join(root, 'extern.svg'), svg)
  await symlink(root, join(environment, 'ausgang'), process.platform === 'win32' ? 'junction' : 'dir')
})
afterAll(() => rm(root, { recursive: true, force: true }))

describe('Lokale Bilder in Markdown', () => {
  it('übergibt die SVG-Datei als Bytes für ein isoliertes Bild', async () => {
    const image = await read('bild.svg')
    expect(image).toMatchObject({ mimeType: 'image/svg+xml' })
    if ('data' in image) expect(new TextDecoder().decode(image.data)).toBe(svg)
  })
  it.each([
    ['fehlt.png', 'missing'],
    ['gross.png', 'too-large'],
    ['falsch.png', 'type'],
    ['falsch.svg', 'type'],
    ['bild.txt', 'type'],
    ['ausgang/extern.svg', 'outside']
  ] as const)('lehnt %s mit Begründung ab', async (name, reason) => {
    expect(await read(name)).toEqual({ reason })
  })
})
