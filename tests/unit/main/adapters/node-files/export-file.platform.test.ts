// Ticket 24: Die Zieldatei eines Exports entsteht atomar. Ein Fehler beim Schreiben oder Ersetzen lässt eine
// bestehende Datei Byte für Byte unverändert, und keine Temp-Datei bleibt liegen. Echte Dateien in `mkdtemp`.
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exportFiles } from '@src/main/adapters/node-files/export-file'

let folder: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-export-'))
})

afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

const bytes = (text: string) => new TextEncoder().encode(text)

describe('Zieldatei des Exports (Ticket 24)', () => {
  it('legt eine neue Datei an und ersetzt eine bestehende ganz', async () => {
    const target = join(folder, 'bericht.html')
    expect(await exportFiles().write(target, bytes('erste'))).toEqual({ written: true })
    expect(await readFile(target, 'utf8')).toBe('erste')
    expect(await exportFiles().write(target, bytes('zweite'))).toEqual({ written: true })
    expect(await readFile(target, 'utf8')).toBe('zweite')
    expect(await readdir(folder)).toEqual(['bericht.html'])
  })

  it('lässt die bestehende Datei unverändert und räumt die Temp-Datei weg, wenn das Ersetzen scheitert', async () => {
    const target = join(folder, 'bericht.pdf')
    await writeFile(target, 'alt')
    const failing = exportFiles(async () => {
      throw new Error('Ersetzen gescheitert')
    })
    expect(await failing.write(target, bytes('neu'))).toEqual({ reason: 'unavailable' })
    expect(await readFile(target, 'utf8')).toBe('alt')
    expect(await readdir(folder)).toEqual(['bericht.pdf'])
  })

  it('schreibt nicht in einen Ordner, der nicht da ist, und nicht über einen Ordner', async () => {
    expect(await exportFiles().write(join(folder, 'fehlt', 'x.json'), bytes('{}'))).toEqual({ reason: 'unavailable' })
    await mkdir(join(folder, 'ordner.json'))
    expect(await exportFiles().write(join(folder, 'ordner.json'), bytes('{}'))).toEqual({ reason: 'unavailable' })
    expect((await readdir(folder)).sort()).toEqual(['ordner.json'])
  })

  // I17: Fehlt das Schreibrecht im Ordner des Ziels, ist das ein anderes Wort als ein Ziel, das es nicht gibt.
  it('nennt ein fehlendes Schreibrecht beim Anlegen denied und lässt die bestehende Datei unverändert', async () => {
    const target = join(folder, 'bericht.json')
    await writeFile(target, 'alt')
    for (const code of ['EACCES', 'EPERM', 'EROFS']) {
      const refused = exportFiles(undefined, async () => {
        throw Object.assign(new Error('kein Recht'), { code })
      })
      expect(await refused.write(target, bytes('neu'))).toEqual({ reason: 'denied' })
    }
    expect(await readFile(target, 'utf8')).toBe('alt')
    expect(await readdir(folder)).toEqual(['bericht.json'])
  })

  // Unter Windows heißt EPERM beim Ersetzen meist: Ein anderes Programm hält die Datei offen, kein fehlendes Recht.
  it('nennt ein gescheitertes Ersetzen unavailable, auch mit EPERM', async () => {
    const target = join(folder, 'bericht.pdf')
    await writeFile(target, 'alt')
    const held = exportFiles(async () => {
      throw Object.assign(new Error('gehalten'), { code: 'EPERM' })
    })
    expect(await held.write(target, bytes('neu'))).toEqual({ reason: 'unavailable' })
    expect(await readFile(target, 'utf8')).toBe('alt')
  })

  it('nimmt nur absolute Pfade', async () => {
    expect(await exportFiles().write('bericht.json', bytes('{}'))).toEqual({ reason: 'unavailable' })
  })
})
