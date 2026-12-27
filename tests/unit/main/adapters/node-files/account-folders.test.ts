import { mkdir, mkdtemp, readdir, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeAccountFolders as folders } from '@src/main/adapters/node-files/account-folders'

let base: string
beforeEach(async () => void (base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-konten-')))))
afterEach(() => rm(base, { recursive: true, force: true }))

describe('Ordner eines Kontos', () => {
  it('unterscheidet Ordner, Datei und fehlenden Pfad', async () => {
    await writeFile(join(base, 'datei'), '')
    expect(await folders.kind(base)).toBe('folder')
    expect(await folders.kind(join(base, 'datei'))).toBe('other')
    expect(await folders.kind(join(base, 'fehlt'))).toBe('missing')
  })

  it('legt genau einen leeren Ordner an, nie seine Eltern und nie über einen vorhandenen', async () => {
    const folder = join(base, '.claude-arbeit')
    expect(await folders.create(folder)).toEqual({ created: true })
    expect((await stat(folder)).isDirectory()).toBe(true)
    expect(await readdir(folder)).toEqual([])
    expect(await folders.create(folder)).toEqual({ reason: 'failed' })
    expect(await folders.create(join(base, 'a', 'b'))).toEqual({ reason: 'failed' })
    expect(await readdir(base)).toEqual(['.claude-arbeit'])
  })

  it('löst einen Verweis auf, auch vor einem Ordner, den es noch nicht gibt', async () => {
    await mkdir(join(base, 'echt'))
    await symlink(join(base, 'echt'), join(base, 'verweis'), 'junction')
    expect(await folders.real(join(base, 'verweis'))).toBe(join(base, 'echt'))
    expect(await folders.real(join(base, 'verweis', 'neu'))).toBe(join(base, 'echt', 'neu'))
  })
})
