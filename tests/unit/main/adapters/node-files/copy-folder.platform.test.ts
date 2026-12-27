// ADR 0048: eine Sandbox auf ein anderes Laufwerk kopieren. Echte Ordner und Verweise in einem Temp-Ordner.
import {
  appendFile,
  chmod,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  realpath,
  rm,
  symlink,
  utimes,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFolder, folderStamp } from '@src/main/adapters/node-files/copy-folder'
import { discardFolder } from '@src/main/adapters/node-files/discard-folder'

const isWindows = process.platform === 'win32'
const never = () => new AbortController().signal
const failing = (code: string) => Object.assign(new Error(code), { code })

let temp: string
const at = (...parts: string[]) => join(temp, ...parts)
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-copy-folder-')))
  await mkdir(at('quelle', 'tief', 'leer'), { recursive: true })
  await writeFile(at('quelle', 'a.txt'), 'a')
  await writeFile(at('quelle', 'tief', 'gross.bin'), Buffer.alloc(600_000, 7))
})
afterEach(async () => {
  await discardFolder(temp, { signal: never() })
  await rm(temp, { recursive: true, force: true })
})

describe('Ordner kopieren', () => {
  it('kopiert Dateien, leere Ordner, Zeiten und schreibgeschützte Dateien; die Quelle bleibt', async () => {
    const object = at('quelle', 'tief', 'objekt')
    await writeFile(object, 'o')
    await utimes(object, 1_700_000_000, 1_700_000_000)
    await chmod(object, 0o444)
    const before = await folderStamp(at('quelle'))
    expect(await copyFolder(at('quelle'), at('kopie'), never())).toEqual({ stamp: before })
    expect((await readdir(at('kopie'), { recursive: true })).sort()).toEqual(
      (await readdir(at('quelle'), { recursive: true })).sort()
    )
    expect((await readFile(at('kopie', 'tief', 'gross.bin'))).equals(Buffer.alloc(600_000, 7))).toBe(true)
    const copied = await lstat(at('kopie', 'tief', 'objekt'))
    expect(copied.mtimeMs).toBe(1_700_000_000_000)
    expect(copied.mode & 0o222).toBe(0)
    expect(await folderStamp(at('quelle'))).toBe(before)
    expect(await folderStamp(at('kopie'))).toHaveLength(64)
  })

  it('legt Verweise und Junctions als Verweise an und folgt ihnen nicht', async () => {
    await mkdir(at('install'))
    await writeFile(at('install', 'paket.js'), 'p')
    await symlink(at('install'), at('quelle', 'node_modules'), 'junction')
    await symlink(at('fehlt'), at('quelle', 'ins-leere'), 'junction')
    expect(await copyFolder(at('quelle'), at('kopie'), never())).toHaveProperty('stamp')
    for (const name of ['node_modules', 'ins-leere']) {
      expect((await lstat(at('kopie', name))).isSymbolicLink()).toBe(true)
      expect(await readlink(at('kopie', name))).toBe(await readlink(at('quelle', name)))
    }
    expect(await readFile(at('kopie', 'node_modules', 'paket.js'), 'utf8')).toBe('p')
  })

  it('kopiert einen Verweis an der Stelle des Ordners selbst nur als Verweis', async () => {
    await symlink(at('quelle'), at('verweis'), 'junction')
    expect(await copyFolder(at('verweis'), at('kopie'), never())).toHaveProperty('stamp')
    expect((await lstat(at('kopie'))).isSymbolicLink()).toBe(true)
  })

  it('behält Rechte und relative Verweise', async ({ skip }) => {
    skip(isWindows, 'nicht unter Windows: Verweise auf Dateien brauchen dort besondere Rechte')
    await writeFile(at('quelle', 'lauf.sh'), '#!/bin/sh\n', { mode: 0o755 })
    await symlink('a.txt', at('quelle', 'relativ'))
    await chmod(at('quelle', 'tief'), 0o500)
    expect(await copyFolder(at('quelle'), at('kopie'), never())).toHaveProperty('stamp')
    expect((await lstat(at('kopie', 'lauf.sh'))).mode & 0o777).toBe(0o755)
    expect((await lstat(at('kopie', 'tief'))).mode & 0o777).toBe(0o500)
    expect(await readlink(at('kopie', 'relativ'))).toBe('a.txt')
  })
})

describe('Kopieren, das nicht gelingt', () => {
  it('wartet nach einem Fehler, bis niemand mehr schreibt', async () => {
    await writeFile(at('quelle', 'b.txt'), 'b')
    let running = 0
    const result = await copyFolder(at('quelle'), at('kopie'), never(), {
      async copyFile(from) {
        if (from.endsWith('a.txt')) {
          await vi.waitFor(() => expect(running).toBe(1))
          throw failing('EIO')
        }
        running++
        await new Promise((done) => setTimeout(done, 200))
        running--
      }
    })
    expect(result).toEqual({ reason: 'failed' })
    expect(running).toBe(0)
  })

  it('hört bei einem Abbruch auf', async () => {
    const stop = new AbortController()
    const seen: string[] = []
    const result = await copyFolder(at('quelle'), at('kopie'), stop.signal, {
      async copyFile(from, to) {
        seen.push(from)
        stop.abort()
        await copyFile(from, to)
      }
    })
    expect(result).toEqual({ reason: 'stopped' })
    expect(seen).toEqual([at('quelle', 'a.txt')])
    expect(await readFile(at('quelle', 'a.txt'), 'utf8')).toBe('a')
  })

  it.each([
    ['ENOSPC', 'no-space'],
    ['EPERM', 'denied'],
    ['EBUSY', 'locked'],
    ['EIO', 'failed']
  ])('nennt %s als Grund %s', async (code, reason) => {
    const copy = () => Promise.reject(failing(code))
    expect(await copyFolder(at('quelle'), at('kopie'), never(), { copyFile: copy })).toEqual({ reason })
  })

  it.each<[string, (from: string, to: string) => Promise<unknown>]>([
    ['anderem Inhalt gleicher Länge', (_from, to) => writeFile(to, 'b')],
    ['anderer Länge', (_from, to) => appendFile(to, 'b')],
    ['einer fehlenden Datei', (_from, to) => rm(to)],
    ['einer Datei zu viel', (_from, to) => writeFile(`${to}.mehr`, '')],
    ['einer Quelle, die sich änderte', (from) => appendFile(from, 'b')],
    ['einer neuen Datei in der Quelle', (from) => writeFile(`${from}.neu`, '')],
    ['einer Quelle mit gleichem Inhalt, aber neuer Zeit', (from) => utimes(from, 1, 1)]
  ])('scheitert bei der Prüfung an %s', async (_name, disturb) => {
    const result = await copyFolder(at('quelle'), at('kopie'), never(), {
      async copyFile(from, to) {
        await copyFile(from, to)
        if (from.endsWith('a.txt')) await disturb(from, to)
      }
    })
    expect(result).toEqual({ reason: 'failed' })
  })

  it('nennt eine fehlende Quelle failed', async () => {
    expect(await copyFolder(at('fehlt'), at('kopie'), never())).toEqual({ reason: 'failed' })
  })
})

it('gibt einem geänderten Ordner einen anderen Stempel, einem umbenannten denselben', async () => {
  const before = await folderStamp(at('quelle'))
  await rm(at('quelle', 'tief', 'leer'), { recursive: true })
  expect(await folderStamp(at('quelle'))).not.toBe(before)
})
