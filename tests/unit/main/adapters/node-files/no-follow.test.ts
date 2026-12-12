import { constants } from 'node:fs'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { openChecked, openNoFollow } from '@src/main/adapters/node-files/no-follow'

/** Der Weg ohne `O_NOFOLLOW` (Windows) läuft hier auf jedem System. */
describe('Öffnen ohne Verweis am Ende', () => {
  let root = ''
  beforeAll(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-no-follow-')))
    await writeFile(join(root, 'echt.txt'), 'Inhalt')
  })
  afterAll(() => rm(root, { force: true, recursive: true }))

  it.each([
    ['mit O_NOFOLLOW', openNoFollow],
    ['geprüft', openChecked]
  ])('öffnet eine Datei %s', async (_, openFile) => {
    const file = await openFile(join(root, 'echt.txt'), constants.O_RDONLY)
    try {
      expect(await file.readFile('utf8')).toBe('Inhalt')
    } finally {
      await file.close()
    }
  })

  it.each([
    ['mit O_NOFOLLOW', openNoFollow],
    ['geprüft', openChecked]
  ])('scheitert %s an einem Verweis mit ELOOP', async (_, openFile) => {
    const link = join(root, `verweis-${openFile.name}.txt`)
    if (!(await tryFileSymlink(join(root, 'echt.txt'), link))) return
    await expect(openFile(link, constants.O_RDONLY)).rejects.toMatchObject({ code: 'ELOOP' })
  })

  it('legt mit O_CREAT und O_EXCL nur neu an', async () => {
    const path = join(root, 'neu.txt')
    const flags = constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY
    const file = await openChecked(path, flags, 0o600)
    await file.writeFile('neu')
    await file.close()
    expect(await readFile(path, 'utf8')).toBe('neu')
    await expect(openChecked(path, flags, 0o600)).rejects.toMatchObject({ code: 'EEXIST' })
  })

  it('scheitert an einer fehlenden Datei wie open', async () => {
    await expect(openChecked(join(root, 'fehlt.txt'), constants.O_RDONLY)).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
