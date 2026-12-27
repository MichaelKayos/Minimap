/**
 * Dateien nur für den eigenen Nutzer (`src/main/adapters/private-file.ts`): ganz oder gar nicht geschrieben, ohne
 * übrige Zwischendatei, Rechte 0600 unter macOS und Linux.
 */
import { chmod, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tightenPrivateFile, writePrivateFile } from '@src/main/adapters/private-file'

const posix = process.platform !== 'win32'
let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'private-file-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('writePrivateFile', () => {
  it('legt den Ordner an, schreibt den Inhalt und lässt keine Zwischendatei zurück', async () => {
    const file = join(root, 'neu', 'token.json')
    expect(await writePrivateFile(file, 'eins')).toBe(true)
    expect(await writePrivateFile(file, 'zwei')).toBe(true)
    expect(await readFile(file, 'utf8')).toBe('zwei')
    expect(await readdir(join(root, 'neu'))).toEqual(['token.json'])
  })

  it.skipIf(!posix)('schreibt mit 0600 in einen Ordner 0700', async () => {
    const file = join(root, 'neu', 'token.json')
    await writePrivateFile(file, 'x')
    expect((await stat(file)).mode & 0o777).toBe(0o600)
    expect((await stat(join(root, 'neu'))).mode & 0o777).toBe(0o700)
  })

  it('scheitert ohne Ausnahme, wenn der Ordner eine Datei ist', async () => {
    await writeFile(join(root, 'belegt'), '')
    expect(await writePrivateFile(join(root, 'belegt', 'token.json'), 'x')).toBe(false)
  })
})

describe('tightenPrivateFile', () => {
  it.skipIf(!posix)('nimmt Gruppe und anderen die Rechte', async () => {
    const file = join(root, 'offen')
    await writeFile(file, '')
    await chmod(file, 0o644)
    await tightenPrivateFile(file)
    expect((await stat(file)).mode & 0o777).toBe(0o600)
  })

  it('lässt eine fehlende Datei in Ruhe', async () => {
    await expect(tightenPrivateFile(join(root, 'fehlt'))).resolves.toBeUndefined()
  })
})
