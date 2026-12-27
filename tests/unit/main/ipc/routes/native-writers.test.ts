import { it, expect, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { absolutePath } from '@src/shared/brands'
import { createNativeFolders } from '@src/main/git'
import { setup } from './native-harness'

const root = absolutePath('/root')
async function world() {
  const folders = createNativeFolders({
    platform: 'posix',
    linked: async () => [],
    realPath: async (path) => path,
    directoryId: async (path) => path,
    occupied: async () => () => false,
    reserve: () => ({ dispose: vi.fn() })
  })
  const { a, call, open, provider } = setup('wait', undefined, undefined, undefined, undefined, folders)
  const emit = vi.spyOn(provider, 'open')
  const start = vi.spyOn(provider, 'start')
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['workspace', 'read-only'],
      features: { stream: 'confirmed', sandbox: 'confirmed', 'workspace-write': 'confirmed' }
    }
  })
  const input = await open()
  const write = { ...input, options: { ...input.options, profile: 'workspace' as const } }
  return {
    folders,
    provider,
    start,
    send: () => call(native.start, write, a),
    resume: () => call(native.resume, input.sessionId, a),
    lost: () => emit.mock.calls[0]![1]({ kind: 'connection-lost', sessionId: input.sessionId, sequence: 3 })
  }
}

it('startet den Chat neben einer laufenden direkten CLI ohne Rückfrage, neben einem Workflow nicht', async () => {
  const { folders, start, send } = await world()
  const workflow = await folders.claimWriter(root, root, { kind: 'workflow', canShare: () => true })
  if ('reason' in workflow) throw Error(workflow.reason)
  expect(await send()).toEqual({ reason: 'busy' })
  expect(start).not.toHaveBeenCalled()
  workflow.value.dispose()
  const holder = await folders.claimWriter(root, root, { kind: 'direct', attended: true, canShare: () => true })
  if ('reason' in holder) throw Error(holder.reason)
  expect(await send()).toHaveProperty('value')
  holder.value.dispose()
  expect(await folders.claimWriter(root, root, { kind: 'workflow' })).toEqual({ reason: 'busy' })
  expect(start).toHaveBeenCalledOnce()
})

it('lässt nach Verbindungsverlust erst nach bestätigtem Ende wieder in die Arbeitskopie schreiben', async () => {
  const { folders, provider, send, lost } = await world()
  let end = () => {}
  provider.close = () =>
    new Promise((resolve) => {
      end = () => resolve({ value: true })
    })
  expect(await send()).toHaveProperty('value')
  lost()
  const another = () => folders.claimWriter(root, root, { kind: 'workflow' })
  expect(await another()).toEqual({ reason: 'busy' })
  end()
  await vi.waitFor(async () => expect(await another()).toHaveProperty('value'))
})

it('gibt eine unklare schreibende Quelle auch nach Zeitablauf nicht zum Überschreiben frei', async () => {
  vi.useFakeTimers()
  try {
    const { folders, provider, send, lost, resume } = await world()
    provider.close = () => new Promise(() => {})
    await send()
    lost()
    await vi.advanceTimersByTimeAsync(2500)
    expect(await resume()).toHaveProperty('reason', 'busy')
    expect(await folders.claimWriter(root, root, { kind: 'workflow' })).toEqual({ reason: 'busy' })
  } finally {
    vi.useRealTimers()
  }
})
