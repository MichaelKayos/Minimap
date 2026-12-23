import { mkdtemp, rm, writeFile, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, expect, it } from 'vitest'
import { backupFile, inventory, checkSpace } from '@src/main/adapters/node-files/import-backup'
import { outsideStamp } from '@src/main/adapters/node-files/outside-paths'

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'imports-'))
})
afterEach(async () => rm(root, { recursive: true, force: true }))

it('addiert gleiches Volume, prüft fremdes Volume und sichert das Budget vorab', () => {
  const target = { device: 1, available: 10 }
  expect(
    checkSpace(
      [
        { ...target, bytes: 6 },
        { ...target, bytes: 5 }
      ],
      5,
      10
    )
  ).toBe('space')
  expect(
    checkSpace(
      [
        { ...target, bytes: 6 },
        { ...target, device: 2, bytes: 5 }
      ],
      5,
      10
    )
  ).toBeUndefined()
  expect(checkSpace([{ ...target, bytes: 10 }], 11, 10)).toBe('budget')
})

it('bewahrt Sicherungen sieben Tage und ignoriert fremde Dateinamen', async () => {
  const file = join(root, 'quelle')
  await writeFile(file, 'alt')
  const stamp = outsideStamp(await stat(file))
  const backup = await backupFile(root, file, stamp, new AbortController().signal)
  if ('reason' in backup) throw Error(backup.reason)
  const now = Date.now()
  expect(await inventory(root, now)).toBe(3)
  expect(await inventory(root, now + 7 * 86400000)).toBe(0)
  expect(await readFile(file, 'utf8')).toBe('alt')
  expect(await backupFile(root, file, 'fremd', new AbortController().signal)).toEqual({ reason: 'changed' })
})
