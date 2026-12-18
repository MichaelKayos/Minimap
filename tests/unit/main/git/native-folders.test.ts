import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeFolders } from '@src/main/git/native-folders'
import { createWorktreeUse } from '@src/main/git/worktree-use'
import type { Occupancy } from '@src/shared/sessions/checkout-occupancy'

const root = absolutePath('C:/root')
const linked = 'C:/linked'
it('prüft direkte und automatische Schreiber auch bei Unterordnern und gleicher physischer Identität', async () => {
  const { folders, directoryId } = setup()
  const cli = await folders.claimWriter(root, absolutePath('C:/root/src'), { kind: 'direct' })
  if ('reason' in cli) throw Error(cli.reason)
  expect(await folders.claim(root, undefined, true)).toEqual({ reason: 'busy' })
  const other = await folders.claimWriter(root, absolutePath(linked), { kind: 'workflow' })
  expect(other).toHaveProperty('value')
  if ('value' in other) other.value.dispose()
  directoryId.mockResolvedValue('B')
  expect(await folders.claimWriter(root, absolutePath(linked), { kind: 'workflow' })).toEqual({ reason: 'busy' })
  cli.value.dispose()
  expect(await folders.claim(root, undefined, true)).toHaveProperty('value')
})

it('teilt einen belegten Ordner mit einem Start mit Menschen davor, ohne Rückfrage, und hält beide Reservierungen bis zum Ende', async () => {
  const { folders, use } = setup()
  const first = await folders.claim(root, undefined, true, {
    kind: 'chat',
    label: 'Chat 1',
    attended: true,
    canShare: () => true
  })
  if ('reason' in first) throw Error(first.reason)
  const second = await folders.claimWriter(root, root, { kind: 'direct', attended: true })
  if ('reason' in second) throw Error(second.reason)
  first.value.dispose()
  first.value.dispose()
  expect(await folders.claimWriter(root, root, { kind: 'workflow' })).toEqual({ reason: 'busy' })
  expect(use.reserveCleanup(root)).toBeUndefined()
  second.value.dispose()
  expect(use.reserveCleanup(root)).toBeDefined()
})

it('teilt keinen Ordner mit einem unbeaufsichtigten oder endenden Schreiber', async () => {
  const { folders } = setup()
  const workflow = await folders.claimWriter(root, root, { kind: 'workflow', canShare: () => true })
  if ('reason' in workflow) throw Error(workflow.reason)
  expect(await folders.claim(root, undefined, true, { kind: 'chat', attended: true })).toEqual({ reason: 'busy' })
  workflow.value.dispose()
  let ending = false
  const chat = await folders.claim(root, undefined, true, { kind: 'chat', attended: true, canShare: () => !ending })
  if ('reason' in chat) throw Error(chat.reason)
  ending = true
  expect(await folders.claimWriter(root, root, { kind: 'terminal', attended: true })).toEqual({ reason: 'busy' })
  expect(await folders.claim(root, undefined, false)).toHaveProperty('value')
})

it('teilt mit fremden Sessions nur bei einem Start mit Menschen davor und nie in einem Übergang', async () => {
  let occupancy: Occupancy = { ids: ['a'], labels: ['A'] }
  const { folders } = setup(() => occupancy)
  expect(await folders.claimWriter(root, root, { kind: 'workflow' })).toEqual({ reason: 'busy' })
  expect(await folders.claimWriter(root, root, { kind: 'automatic' })).toEqual({ reason: 'busy' })
  const manual = await folders.claimWriter(root, root, { kind: 'terminal', attended: true })
  if ('reason' in manual) throw Error(manual.reason)
  manual.value.dispose()
  occupancy = 'blocked'
  expect(await folders.claimWriter(root, root, { kind: 'terminal', attended: true })).toEqual({ reason: 'busy' })
})

function setup(occupancy: () => Occupancy = () => false) {
  const use = createWorktreeUse('win32')
  const directoryId = vi.fn(async (path: string) => (path === linked ? 'A' : 'B'))
  const realPath = vi.fn(async (path: string) => path)
  const folders = createNativeFolders({
    platform: 'win32',
    linked: async () => [linked],
    realPath,
    directoryId,
    reserve: use.reserveShellFolder,
    occupied: async () => () => occupancy()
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
  directoryId.mockResolvedValue('B')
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
