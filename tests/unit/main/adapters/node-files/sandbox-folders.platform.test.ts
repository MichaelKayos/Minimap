import { mkdir, mkdtemp, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

let root: AbsolutePath
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-folders-'))))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const at = (...parts: string[]) => absolutePath(join(root, ...parts))
const failing = (code: string) => Object.assign(new Error(code), { code })
const noWait = async () => {}

describe('Ordner im Sandbox-Ordner', () => {
  it('legt den Sandbox-Ordner samt Eltern an, auch ein zweites Mal', async () => {
    const folders = sandboxFolders()
    expect(await folders.resolve(at('a', 'b'))).toBeUndefined()
    expect(await folders.ensure(at('a', 'b'))).toEqual({ path: at('a', 'b') })
    expect(await folders.ensure(at('a', 'b'))).toEqual({ path: at('a', 'b') })
    expect(await folders.resolve(at('a', 'b'))).toBe(at('a', 'b'))
  })

  it('legt einen Unterordner nur neu an und überschreibt beim Umbenennen nichts', async () => {
    const folders = sandboxFolders()
    expect(await folders.create(root, 'neu')).toEqual({ path: at('neu') })
    expect(await folders.create(root, 'neu')).toEqual({ reason: 'exists' })
    await mkdir(at('leer'))
    expect(await folders.has(at('leer'))).toBe(true)
    expect(await folders.move(at('neu'), root, 'leer')).toEqual({ reason: 'exists' })
    expect(await folders.move(at('neu'), root, 'fertig')).toEqual({ path: at('fertig') })
    expect((await readdir(root)).sort()).toEqual(['fertig', 'leer'])
  })

  it('wartet beim Umbenennen auf einen gehaltenen Ordner, aber nicht ewig', async () => {
    const move = vi
      .fn((from: string, to: string) => rename(from, to))
      .mockRejectedValueOnce(failing('EBUSY'))
      .mockRejectedValueOnce(failing('EPERM'))
    await mkdir(at('neu'))
    expect(await sandboxFolders(move, noWait).move(at('neu'), root, 'fertig')).toEqual({ path: at('fertig') })
    expect(move).toHaveBeenCalledTimes(3)
    const held = vi.fn(async () => Promise.reject(failing('EPERM')))
    expect(await sandboxFolders(held, noWait).move(at('fertig'), root, 'x')).toEqual({ reason: 'denied' })
    expect(held).toHaveBeenCalledTimes(10)
  })

  it.each([
    ['ENOSPC', 'no-space'],
    ['EXDEV', 'other-drive'],
    ['EIO', 'failed']
  ])('nennt %s ohne Wiederholung %s', async (code, reason) => {
    const move = vi.fn(async () => Promise.reject(failing(code)))
    expect(await sandboxFolders(move, noWait).move(at('neu'), root, 'x')).toEqual({ reason })
    expect(move).toHaveBeenCalledTimes(1)
  })

  it('kopiert unter einen neuen Namen mit demselben Stempel, auch nach dem Umbenennen der Quelle', async () => {
    const folders = sandboxFolders()
    await mkdir(at('alt', 'tief'), { recursive: true })
    await writeFile(at('alt', 'tief', 'a.txt'), 'a')
    const copied = await folders.copy(at('alt'), root, 'kopie', new AbortController().signal)
    const stamp = await folders.stamp(at('alt'))
    expect(copied).toEqual({ path: at('kopie'), stamp })
    await folders.move(at('alt'), root, 'neu')
    expect(await folders.stamp(at('neu'))).toBe(stamp)
    expect(await folders.stamp(at('alt'))).toBeUndefined()
    expect(await folders.copy(at('alt'), root, 'nichts', new AbortController().signal)).toEqual({ reason: 'failed' })
  })

  it('entfernt einen Ordner mit Inhalt; ein fehlender ist kein Fehler', async () => {
    await mkdir(at('voll', 'tief'), { recursive: true })
    await writeFile(at('voll', 'tief', 'a.txt'), 'a')
    expect(await sandboxFolders().remove(at('voll'))).toBe('removed')
    expect(await sandboxFolders().remove(at('voll'))).toBe('removed')
    expect(await readdir(root)).toEqual([])
  })

  it('meldet eine Datei an der Stelle des Sandbox-Ordners als Grund', async () => {
    await writeFile(at('datei'), '')
    expect(await sandboxFolders().ensure(at('datei', 'x'))).toHaveProperty('reason')
  })
})
