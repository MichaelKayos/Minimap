import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { PREVIEW_HTML_BYTES, PREVIEW_IMAGE_BYTES, PREVIEW_TEXT_BYTES } from '@src/shared/explorer'
import { markdownCurrent, readPreview } from '@src/main/explorer/preview'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let root: string
let environment: AbsolutePath

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-preview-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(join(environment, 'docs'), { recursive: true })
  await writeFile(join(root, 'geheim.txt'), 'geheim')
  await writeFile(join(environment, 'docs', 'notiz.txt'), 'Grüße\n')
})

afterAll(() => rm(root, { recursive: true, force: true }))

async function file(name: string, content: string | Uint8Array): Promise<string> {
  await writeFile(join(environment, name), content)
  return name
}

it('prüft vor der Rücknahme noch einmal die Datei einschließlich Zeilenenden und BOM', async () => {
  const entry = entryPath(await file('stand.md', '\ufeffAlt\r\n'))
  const read = await readPreview(environmentFiles, environment, entry)
  if (read.kind !== 'text') throw new Error('Text fehlt')
  expect(await markdownCurrent(environmentFiles, environment, entry, read.hash)).toBe(true)
  await file(entry, 'Alt\n')
  expect(await markdownCurrent(environmentFiles, environment, entry, read.hash)).toBe(false)
  await rm(join(environment, entry))
  expect(await markdownCurrent(environmentFiles, environment, entry, read.hash)).toBe(false)
})
describe('readPreview', () => {
  it.each([
    [1, -1, undefined, false],
    [1, 0, undefined, false],
    [1, 1, 'deferred', false],
    [5, -1, 'deferred', false],
    [5, 0, 'deferred', false],
    [5, 1, 'large', false],
    [20, -1, 'large', false],
    [20, 0, 'large', false],
    [20, 1, 'large', true]
  ] as const)('liest Markdown bei %i MiB und %i Byte', async (mib, delta, mode, truncated) => {
    const size = mib * 1024 * 1024 + delta
    const name = entryPath(await file('gross.MARKDOWN', 'a'.repeat(size - 2) + 'ü'))
    const preview = await readPreview(environmentFiles, environment, name)
    expect(preview.kind).toBe('text')
    if (preview.kind !== 'text') return
    expect(preview.markdownMode).toBe(mode)
    expect(preview.truncated).toBe(truncated)
    expect(preview.text.length).toBe(size - (truncated ? 2 : 1))
    expect(preview.text.at(-1)).toBe(truncated ? 'a' : 'ü')
  })

  it('liefert Text ganz', async () => {
    expect(await readPreview(environmentFiles, environment, entryPath('docs/notiz.txt'))).toEqual({
      kind: 'text',
      text: 'Grüße\n',
      truncated: false,
      hash: expect.any(String)
    })
  })

  it('liefert eine leere Datei als leeren Text', async () => {
    expect(await readPreview(environmentFiles, environment, entryPath(await file('leer', '')))).toEqual({
      kind: 'text',
      text: '',
      truncated: false,
      hash: expect.any(String)
    })
  })

  it('liest von einer großen Datei nur den Anfang, ohne ein halbes Zeichen', async () => {
    // Das „ü“ hat zwei Bytes und liegt genau auf der Grenze.
    const start = 'a'.repeat(PREVIEW_TEXT_BYTES - 1)
    const name = entryPath(await file('gross.log', `${start}ü und mehr`))
    expect(await readPreview(environmentFiles, environment, name)).toEqual({
      kind: 'text',
      text: start,
      truncated: true,
      hash: expect.any(String)
    })
  })

  it.each(['bild.png', 'bild.JPG', 'bild.jpeg', 'bild.gif', 'bild.svg', 'bild.webp'])(
    'meldet %s als Bild ohne Bytes',
    async (name) => {
      const preview = await readPreview(environmentFiles, environment, entryPath(await file(name, 'inhalt')))
      expect(preview).toEqual({ kind: 'image' })
    }
  )

  it('zeigt ein riesiges Bild nicht an', async () => {
    const name = entryPath(await file('riesig.png', ''))
    await truncate(join(environment, name), PREVIEW_IMAGE_BYTES + 1)
    expect(await readPreview(environmentFiles, environment, name)).toEqual({ kind: 'none', tooLarge: true })
  })

  /** Eine Datei mit Text am Anfang, auf `size` Bytes verlängert. */
  async function large(name: string, size: number): Promise<string> {
    await file(name, 'a'.repeat(PREVIEW_TEXT_BYTES + 10))
    await truncate(join(environment, name), size)
    return name
  }

  it('meldet eine HTML-Datei über der Grenze als zu groß zum Rendern', async () => {
    const name = entryPath(await large('riesig.html', PREVIEW_HTML_BYTES + 1))
    expect(await readPreview(environmentFiles, environment, name)).toMatchObject({
      kind: 'text',
      truncated: true,
      tooLargeToRender: true
    })
  })

  it.each([
    ['klein.html', 'eine kleine HTML-Datei', 100],
    ['riesig.txt', 'eine große Textdatei', PREVIEW_HTML_BYTES + 1]
  ])('setzt kein tooLargeToRender für %s (%s)', async (name, _case, size) => {
    const path = size > PREVIEW_TEXT_BYTES ? await large(name, size) : await file(name, '<p>hallo</p>')
    const preview = await readPreview(environmentFiles, environment, entryPath(path))
    expect(preview.kind).toBe('text')
    expect(preview).not.toHaveProperty('tooLargeToRender')
  })

  it.each([
    ['dokument.pdf', '%PDF-1.7 nur Text'],
    ['programm.bin', 'ab\0cd'],
    ['latin1.txt', new Uint8Array([0x47, 0x72, 0xfc, 0xdf, 0x65])]
  ])('hat für %s keine Vorschau', async (name, content) => {
    expect(await readPreview(environmentFiles, environment, entryPath(await file(name, content)))).toEqual({
      kind: 'none'
    })
  })

  it('wartet nicht auf eine FIFO-Datei', async ({ skip }) => {
    if (process.platform === 'win32') skip('Windows kennt kein mkfifo.')
    execFileSync('mkfifo', [join(environment, 'pipe')])
    expect(await readPreview(environmentFiles, environment, entryPath('pipe'))).toEqual({ kind: 'none' })
  })

  it('folgt einem Verweis innerhalb der Umgebung', async ({ skip }) => {
    if (!(await tryFileSymlink(join(environment, 'docs', 'notiz.txt'), join(environment, 'innen')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await readPreview(environmentFiles, environment, entryPath('innen'))).toMatchObject({ text: 'Grüße\n' })
  })

  it('nimmt die Bildart vom Namen im Baum', async ({ skip }) => {
    await file('rohdaten', 'inhalt')
    if (!(await tryFileSymlink(join(environment, 'rohdaten'), join(environment, 'verweis.png')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await readPreview(environmentFiles, environment, entryPath('verweis.png'))).toMatchObject({
      kind: 'image'
    })
  })

  it('liest nichts über einen Verweis nach außen', async () => {
    const fileLinked = await tryFileSymlink(join(root, 'geheim.txt'), join(environment, 'raus.txt'))
    await symlink(root, join(environment, 'raus-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    if (fileLinked) {
      expect(await readPreview(environmentFiles, environment, entryPath('raus.txt'))).toEqual({
        kind: 'unavailable',
        reason: 'outside'
      })
    }
    expect(await readPreview(environmentFiles, environment, entryPath('raus-ordner/geheim.txt'))).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
  })

  it.each(['../geheim.txt', 'docs/../../geheim.txt', '', 'docs', 'fehlt.txt'])(
    'liest nichts für den Pfad %j',
    async (path) => {
      expect(await readPreview(environmentFiles, environment, entryPath(path))).toEqual({
        kind: 'unavailable',
        reason: 'missing'
      })
    }
  )

  it('meldet einen Verweis ohne Ziel als fehlend', async ({ skip }) => {
    if (!(await tryFileSymlink(join(environment, 'weg'), join(environment, 'kaputt')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await readPreview(environmentFiles, environment, entryPath('kaputt'))).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
  })
})
