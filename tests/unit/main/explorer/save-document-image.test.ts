import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, mkdir, realpath, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { saveDocumentImage } from '@src/main/explorer/save-document-image'

let root: AbsolutePath
let project: AbsolutePath
const path = entryPath('docs/Mein Plan.md')
const data = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X2NDWQAAAABJRU5ErkJggg==',
    'base64'
  )
)
const request = { path, folder: 'assets/Mein Plan', name: 'Ein Bild', data }
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-doc-save-'))))
  project = absolutePath(join(root, 'projekt'))
  await mkdir(join(project, 'docs'), { recursive: true })
  await writeFile(join(project, path), 'Entwurf')
})
afterEach(() => rm(root, { recursive: true, force: true }))

describe('Projektbilder ablegen', () => {
  it('legt den Ordner an und reserviert bei parallelen Aufrufen unterschiedliche Namen', async () => {
    const result = await Promise.all([
      saveDocumentImage(files, project, request),
      saveDocumentImage(files, project, request)
    ])
    expect(result).toEqual(
      expect.arrayContaining([{ path: 'assets/Mein Plan/Ein Bild.png' }, { path: 'assets/Mein Plan/Ein Bild-2.png' }])
    )
    expect(await readFile(join(project, path), 'utf8')).toBe('Entwurf')
  })
  it('überschreibt bei Kollision nichts und berücksichtigt den gewählten Ordner', async () => {
    const folder = 'Bilder'
    await mkdir(join(project, 'docs', folder))
    await writeFile(join(project, 'docs', folder, 'Ein Bild.png'), 'Original')
    expect(await saveDocumentImage(files, project, { ...request, folder })).toEqual({ path: 'Bilder/Ein Bild-2.png' })
    expect(await readFile(join(project, 'docs', folder, 'Ein Bild.png'), 'utf8')).toBe('Original')
  })
  it.each([
    { folder: '../extern' },
    { folder: '/extern' },
    { folder: 'bilder/../../extern' },
    { folder: '.git' },
    { name: '../Datei' },
    { name: 'NUL' },
    { name: '' },
    { path: entryPath('docs/kein.txt') }
  ])('verwirft ungültige Ziele %j', async (input) => {
    expect(await saveDocumentImage(files, project, { ...request, ...input })).toEqual({ reason: 'invalid' })
    expect(await readdir(join(project, 'docs'))).toEqual(['Mein Plan.md'])
  })
  it('blockiert ein Ziel über einen Verweis aus der Umgebung', async () => {
    await symlink(root, join(project, 'docs', 'ausgang'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await saveDocumentImage(files, project, { ...request, folder: 'ausgang/bilder' })).toEqual({
      reason: 'outside'
    })
    expect(await readdir(root)).toEqual(['projekt'])
  })
  it('meldet falsche Bilddaten und Schreibfehler ohne Ausweichdatei', async () => {
    expect(await saveDocumentImage(files, project, { ...request, data: new Uint8Array([0]) })).toEqual({
      reason: 'type'
    })
    const createExclusive = vi.fn().mockResolvedValue({ reason: 'no-space' })
    expect(await saveDocumentImage({ ...files, createExclusive }, project, request)).toEqual({ reason: 'no-space' })
    expect(createExclusive).toHaveBeenCalledOnce()
  })
})
