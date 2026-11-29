import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PREVIEW_IMAGE_BYTES, PREVIEW_TEXT_BYTES } from '../../shared/explorer'
import { readPreview } from './preview'

let root: string
let environment: string

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-preview-')))
  environment = join(root, 'projekt')
  await mkdir(join(environment, 'docs'), { recursive: true })
  await writeFile(join(root, 'geheim.txt'), 'geheim')
  await writeFile(join(environment, 'docs', 'notiz.txt'), 'Grüße\n')
})

afterAll(() => rm(root, { recursive: true, force: true }))

async function file(name: string, content: string | Uint8Array): Promise<string> {
  await writeFile(join(environment, name), content)
  return name
}

describe('readPreview', () => {
  it('liefert Text ganz', async () => {
    expect(await readPreview(environment, 'docs/notiz.txt')).toEqual({
      kind: 'text',
      text: 'Grüße\n',
      truncated: false
    })
  })

  it('liefert eine leere Datei als leeren Text', async () => {
    expect(await readPreview(environment, await file('leer', ''))).toEqual({
      kind: 'text',
      text: '',
      truncated: false
    })
  })

  it('liest von einer großen Datei nur den Anfang, ohne ein halbes Zeichen', async () => {
    // Das „ü“ hat zwei Bytes und liegt genau auf der Grenze.
    const start = 'a'.repeat(PREVIEW_TEXT_BYTES - 1)
    const name = await file('gross.log', `${start}ü und mehr`)
    expect(await readPreview(environment, name)).toEqual({
      kind: 'text',
      text: start,
      truncated: true
    })
  })

  it.each([
    ['bild.png', 'image/png'],
    ['bild.JPG', 'image/jpeg'],
    ['bild.jpeg', 'image/jpeg'],
    ['bild.gif', 'image/gif'],
    ['bild.svg', 'image/svg+xml'],
    ['bild.webp', 'image/webp']
  ])('liefert %s als Bild', async (name, mimeType) => {
    const preview = await readPreview(environment, await file(name, 'inhalt'))
    expect(preview).toMatchObject({ kind: 'image', mimeType })
    expect(preview.kind === 'image' && Buffer.from(preview.data).toString()).toBe('inhalt')
  })

  it('zeigt ein riesiges Bild nicht an', async () => {
    const name = await file('riesig.png', '')
    await truncate(join(environment, name), PREVIEW_IMAGE_BYTES + 1)
    expect(await readPreview(environment, name)).toEqual({ kind: 'none', tooLarge: true })
  })

  it.each([
    ['dokument.pdf', '%PDF-1.7 nur Text'],
    ['programm.bin', 'ab\0cd'],
    ['latin1.txt', new Uint8Array([0x47, 0x72, 0xfc, 0xdf, 0x65])]
  ])('hat für %s keine Vorschau', async (name, content) => {
    expect(await readPreview(environment, await file(name, content))).toEqual({ kind: 'none' })
  })

  it('wartet nicht auf eine Pipe', async () => {
    execFileSync('mkfifo', [join(environment, 'pipe')])
    expect(await readPreview(environment, 'pipe')).toEqual({ kind: 'none' })
  })

  it('folgt einem Verweis innerhalb der Umgebung', async () => {
    await symlink(join(environment, 'docs', 'notiz.txt'), join(environment, 'innen'))
    expect(await readPreview(environment, 'innen')).toMatchObject({ text: 'Grüße\n' })
  })

  it('nimmt die Bildart vom Namen im Baum', async () => {
    await file('rohdaten', 'inhalt')
    await symlink(join(environment, 'rohdaten'), join(environment, 'verweis.png'))
    expect(await readPreview(environment, 'verweis.png')).toMatchObject({ mimeType: 'image/png' })
  })

  it('liest nichts über einen Verweis nach außen', async () => {
    await symlink(join(root, 'geheim.txt'), join(environment, 'raus.txt'))
    await symlink(root, join(environment, 'raus-ordner'))
    const outside = { kind: 'unavailable', reason: 'outside' }
    expect(await readPreview(environment, 'raus.txt')).toEqual(outside)
    expect(await readPreview(environment, 'raus-ordner/geheim.txt')).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
  })

  it.each(['../geheim.txt', 'docs/../../geheim.txt', '', 'docs', 'fehlt.txt', 42])(
    'liest nichts für den Pfad %j',
    async (path) => {
      expect(await readPreview(environment, path)).toEqual({
        kind: 'unavailable',
        reason: 'missing'
      })
    }
  )

  it('meldet einen Verweis ohne Ziel als fehlend', async () => {
    await symlink(join(environment, 'weg'), join(environment, 'kaputt'))
    expect(await readPreview(environment, 'kaputt')).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
  })
})
