import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { reserveAutomaticFolder } from '@src/main/app/autopilot-parts'
import { createNativeFolders } from '@src/main/git'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
const root = absolutePath('C:/repo')
const cwd = absolutePath('C:/ticket')
it('schließt native Schreiber und Autopilot in derselben Arbeitskopie gegenseitig aus', async () => {
  const folders = createNativeFolders({
    platform: 'win32',
    linked: async () => [cwd],
    realPath: async (path) => path,
    directoryId: async (path) => path,
    reserve: () => ({ dispose: vi.fn() }),
    occupied: async () => () => false
  })
  const listing = await folders.list(root)
  if ('reason' in listing) throw Error(listing.reason)
  const key = listing.value[1]!.key
  const chat = await folders.claim(root, key, true)
  if ('reason' in chat) throw Error(chat.reason)
  expect(await reserveAutomaticFolder(folders, root, cwd, 'win32')).toBeUndefined()
  chat.value.dispose()
  const automatic = await reserveAutomaticFolder(folders, root, cwd, 'win32')
  expect(automatic).toBeDefined()
  expect(await folders.claim(root, key, true)).toEqual({ reason: 'busy' })
  automatic?.dispose()
  expect(await folders.claim(root, key, true)).toHaveProperty('value')
})
it('verwirft fehlende, belegte und inzwischen verschobene Arbeitskopien', async () => {
  const folders = fakeNativeFolders()
  expect(await reserveAutomaticFolder(folders, root, cwd, 'win32')).toBeUndefined()
  const dispose = vi.fn()
  vi.spyOn(folders, 'claim')
    .mockResolvedValueOnce({ reason: 'busy' })
    .mockResolvedValueOnce({ value: { path: cwd, key: 'root', dispose } })
  expect(await reserveAutomaticFolder(folders, root, root, 'win32')).toBeUndefined()
  expect(await reserveAutomaticFolder(folders, root, root, 'win32')).toBeUndefined()
  expect(dispose).toHaveBeenCalledOnce()
  vi.spyOn(folders, 'list').mockResolvedValue({ reason: 'missing-folder' })
  expect(await reserveAutomaticFolder(folders, root, root, 'win32')).toBeUndefined()
})
it('prüft bei der Auswahl und der Übernahme die Pfadregeln der Plattform', async () => {
  const folders = fakeNativeFolders()
  const dispose = vi.fn()
  vi.spyOn(folders, 'list').mockResolvedValue({ value: [{ path: absolutePath('C:/Ticket'), key: 'k', busy: false }] })
  vi.spyOn(folders, 'claim').mockResolvedValue({ value: { path: absolutePath('c:\\TICKET'), key: 'k', dispose } })
  const result = await reserveAutomaticFolder(folders, root, cwd, 'win32')
  expect(result).toBeDefined()
  result?.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  vi.spyOn(folders, 'list').mockResolvedValue({ value: [{ path: absolutePath('/Ticket'), key: 'k', busy: false }] })
  expect(await reserveAutomaticFolder(folders, absolutePath('/repo'), absolutePath('/ticket'), 'posix')).toBeUndefined()
  expect(folders.claim).toHaveBeenCalledOnce()
})
