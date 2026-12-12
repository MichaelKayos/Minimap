import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeFolders } from '@src/main/git/native-folders'
import { createWorktreeUse } from '@src/main/git/worktree-use'

const root = absolutePath('C:/root')
const linked = 'C:/linked'
function setup() {
  const use = createWorktreeUse('win32')
  const directoryId = vi.fn(async (path: string) => (path === linked ? 'A' : 'B'))
  const realPath = vi.fn(async (path: string) => path)
  const folders = createNativeFolders({
    platform: 'win32',
    linked: async () => [linked],
    realPath,
    directoryId,
    reserve: use.reserveShellFolder,
    occupied: async () => () => false
  })
  return { folders, use, realPath, directoryId }
}

it('reserviert auch bei anderer Windows-Schreibweise vor dem Aufräumen', async () => {
  const { folders, use } = setup()
  const entries = await folders.list(root)
  if ('reason' in entries) throw Error(entries.reason)
  const key = entries.value[1]!.key
  const lock = await folders.claim(root, key, false)
  if ('reason' in lock) throw Error(lock.reason)
  expect(lock.value.path).toBe(linked)
  expect(use.reserveCleanup('c:\\LINKED')).toBeUndefined()
  lock.value.dispose()
  const cleanup = use.reserveCleanup(linked)
  expect(cleanup).toBeDefined()
  expect(await folders.claim(root, key, false)).toEqual({ reason: 'busy' })
})

it('akzeptiert weder einen fremden Pfad noch einen ausgetauschten Ordner oder eine Junction', async () => {
  const { folders, realPath, directoryId } = setup()
  const entries = await folders.list(root)
  if ('reason' in entries) throw Error(entries.reason)
  const key = entries.value[1]!.key
  expect(await folders.claim(root, 'C:/other', false)).toEqual({ reason: 'missing-folder' })
  directoryId.mockResolvedValue('other')
  expect(await folders.claim(root, key, false)).toEqual({ reason: 'missing-folder' })
  directoryId.mockResolvedValue('A')
  realPath.mockImplementation(async (path) => (path === linked ? 'C:/other' : path))
  expect(await folders.claim(root, key, false)).toEqual({ reason: 'missing-folder' })
})
it('belegt dieselbe Arbeitskopie nur für einen Schreiber', async () => {
  const { folders } = setup()
  const [a, b] = await Promise.all([folders.claim(root, undefined, true), folders.claim(root, undefined, true)])
  expect([a, b].filter((item) => 'value' in item)).toHaveLength(1)
  expect(await folders.list(root)).toMatchObject({ value: [{ busy: true }, { busy: false }] })
})
