/** Routinen teilen die Ordnerprüfung mit dem Terminal, nativen Chats und Git. */
import { expect, it, vi, afterEach } from 'vitest'
import { nativeOccupancy } from '@src/main/app/native-lifecycle'
import { withRoutineCheckout } from '@src/main/device-sessions/routine-checkout'
import { createNativeFolders } from '@src/main/git'
import { deferred } from '@tests/support/deferred'
import { session } from '../../builders'
import { config, root, setup } from '../remote-control/routine-fixture'

afterEach(() => vi.useRealTimers())

function checkout() {
  const previousWriter = vi.fn(async (_path: string) => false)
  const rows: ReturnType<typeof session>[] = []
  const dispose = vi.fn()
  const reserve = vi.fn(() => ({ dispose }))
  const folders = createNativeFolders({
    platform: 'posix',
    realPath: async (path) => path,
    directoryId: async (path) => path,
    linked: async () => [],
    reserve,
    previousWriter,
    occupied: nativeOccupancy('posix', () => ({ environmentSessions: async () => rows }), {
      isStartingIn: () => false,
      isResuming: () => false,
      isStopping: () => false
    })
  })
  const chat = () => folders.claimWriter(root, root, { kind: 'chat', attended: true, canShare: () => true })
  return { folders, previousWriter, rows, dispose, chat, reserve }
}

it.each(['workspace', 'full'] as const)(
  'startet mit %s nicht neben einem Schreiber des vorigen Prozesses oder einem Terminal',
  async (capabilityProfile) => {
    const { folders, previousWriter, rows } = checkout()
    const { service, target, latest, prompts, publish } = await setup({ ...config, capabilityProfile }, { folders })
    previousWriter.mockResolvedValueOnce(true)
    await service.order(root, { kind: 'run', ...target })
    await vi.advanceTimersByTimeAsync(1)
    expect(previousWriter).toHaveBeenCalledWith(root)
    expect((await latest())?.status).toBe('folder-busy')
    rows.push(session({ cwd: root, location: 'background', status: 'running' }))
    await service.order(root, { kind: 'run', ...target })
    await vi.advanceTimersByTimeAsync(1)
    expect((await latest())?.status).toBe('folder-busy')
    expect(prompts).toEqual([])
    expect(publish).not.toHaveBeenCalled()
    service.dispose()
  }
)

it('lässt neben einem Chat nur die lesende Routine durch und gibt keinen fremden Ordner frei', async () => {
  const { folders, chat, dispose } = checkout()
  const owner = await chat()
  if ('reason' in owner) throw Error(owner.reason)
  const signal = new AbortController().signal
  const run = vi.fn(async () => ({ status: 'done' }) as const)
  expect(await withRoutineCheckout(folders, root, 'workspace', signal, run)).toEqual({ status: 'folder-busy' })
  expect(await withRoutineCheckout(folders, root, 'read-only', signal, run)).toEqual({ status: 'done' })
  expect(run).toHaveBeenCalledOnce()
  expect(dispose).not.toHaveBeenCalled()
  owner.value.dispose()
})

it('hält auch beim Abbruch den Ordner bis zum Ende der Schreibarbeit gegen Chats und zweite Routinen', async () => {
  const { folders, chat, dispose } = checkout()
  const control = new AbortController()
  const started = deferred<void>()
  const end = deferred<void>()
  const writing = withRoutineCheckout(folders, root, 'full', control.signal, async () => {
    started.resolve()
    await end.promise
    return { status: 'interrupted' }
  })
  await started.promise
  control.abort()
  expect(await chat()).toEqual({ reason: 'busy' })
  const other = new AbortController().signal
  expect(await withRoutineCheckout(folders, root, 'workspace', other, async () => ({ status: 'done' }))).toEqual({
    status: 'folder-busy'
  })
  expect(dispose).not.toHaveBeenCalled()
  end.resolve()
  expect(await writing).toEqual({ status: 'interrupted' })
  expect(dispose).toHaveBeenCalledOnce()
  const next = await chat()
  if ('reason' in next) throw Error(next.reason)
  next.value.dispose()
})

it('reserviert nach Abbruch während der Belegungsprüfung keinen Ordner mehr', async () => {
  const { folders, previousWriter, dispose, reserve } = checkout()
  const control = new AbortController()
  previousWriter.mockImplementationOnce(async () => {
    control.abort()
    return false
  })
  const run = vi.fn(async () => ({ status: 'done' }) as const)
  const result = await withRoutineCheckout(folders, root, 'workspace', control.signal, run)
  expect(result).toEqual({ status: 'interrupted' })
  await new Promise((resolve) => setImmediate(resolve))
  expect(run).not.toHaveBeenCalled()
  expect(reserve).not.toHaveBeenCalled()
  expect(dispose).not.toHaveBeenCalled()
})

it('gibt eine nach dem Abbruch eintreffende Reservierung genau einmal frei', async () => {
  const dispose = vi.fn()
  const granted = deferred<{ value: { dispose: () => void } }>()
  const control = new AbortController()
  const run = vi.fn(async () => ({ status: 'done' }) as const)
  const claim = withRoutineCheckout({ claimWriter: () => granted.promise }, root, 'workspace', control.signal, run)
  control.abort()
  expect(await claim).toEqual({ status: 'interrupted' })
  granted.resolve({ value: { dispose } })
  await new Promise((resolve) => setImmediate(resolve))
  expect(run).not.toHaveBeenCalled()
  expect(dispose).toHaveBeenCalledOnce()
})

it('gibt auch bei einem Anbieterfehler den Ordner frei', async () => {
  const { folders, dispose } = checkout()
  const signal = new AbortController().signal
  await expect(
    withRoutineCheckout(folders, root, 'workspace', signal, async () => {
      throw Error('Anbieter beendet')
    })
  ).rejects.toThrow('Anbieter beendet')
  expect(dispose).toHaveBeenCalledOnce()
})

it('reserviert beim Lesen keinen Ordner und gibt ihn nach einem erfolgreichen Schreibauftrag wieder frei', async () => {
  const { folders, previousWriter, dispose } = checkout()
  const signal = new AbortController().signal
  const started = deferred<void>()
  const end = deferred<void>()
  const reading = withRoutineCheckout(folders, root, 'read-only', signal, async () => {
    started.resolve()
    await end.promise
    return { status: 'done' }
  })
  await started.promise
  expect(previousWriter).not.toHaveBeenCalled()
  const result = await withRoutineCheckout(folders, root, 'workspace', signal, async () => ({ status: 'done' }))
  expect(result).toEqual({ status: 'done' })
  expect(dispose).toHaveBeenCalledOnce()
  end.resolve()
  await reading
  expect(dispose).toHaveBeenCalledOnce()
})

it('löst beim Abbruch die bereits eingetragene Reservierung während der zweiten Ordnerprüfung', async () => {
  const entered = deferred<void>()
  const finish = deferred<string>()
  const dispose = vi.fn()
  let calls = 0
  const folders = createNativeFolders({
    platform: 'posix',
    realPath: async (path) => path,
    directoryId: async (path) => {
      if (++calls !== 2) return path
      entered.resolve()
      return finish.promise
    },
    linked: async () => [],
    reserve: () => ({ dispose }),
    occupied: async () => () => false
  })
  const control = new AbortController()
  const run = vi.fn(async () => ({ status: 'done' }) as const)
  const claim = withRoutineCheckout(folders, root, 'full', control.signal, run)
  await entered.promise
  control.abort()
  await new Promise((resolve) => setImmediate(resolve))
  expect(dispose).toHaveBeenCalledOnce()
  expect(await claim).toEqual({ status: 'interrupted' })
  const chat = await folders.claimWriter(root, root, { kind: 'chat' })
  if ('reason' in chat) throw Error(chat.reason)
  finish.resolve(root)
  await new Promise((resolve) => setImmediate(resolve))
  expect(dispose).toHaveBeenCalledOnce()
  expect(run).not.toHaveBeenCalled()
  chat.value.dispose()
})
