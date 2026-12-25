import { expect, it, vi } from 'vitest'
import { createFolderTasks } from '@src/main/azure-devops/folder-tasks'
import { absolutePath } from '@src/shared/brands'

const [root, other] = [absolutePath('/repo'), absolutePath('/andere')]
/** Läuft, bis jemand abbricht. */
const untilAborted = (signal: AbortSignal) =>
  new Promise<string>((resolve) => signal.addEventListener('abort', () => resolve('abgebrochen')))

it('je Ordner läuft einer; Abbrechen wartet auf sein Ende samt dem, was danach folgt', async () => {
  const tasks = createFolderTasks<{ name: string }>()
  const seen: string[] = []
  const work = tasks.start(root, { name: 'eins' }, undefined, untilAborted, async () => {
    await Promise.resolve()
    seen.push(`danach: ${tasks.of(root)?.name}`)
  })
  const never = vi.fn(async () => 'nie')
  expect(tasks.start(root, { name: 'zwei' }, undefined, never)).toBeUndefined()
  await expect(tasks.start(other, { name: 'zwei' }, undefined, async () => 'fertig')).resolves.toBe('fertig')
  expect(tasks.of(root)).toEqual({ name: 'eins' })
  await tasks.cancel(root)
  expect(seen).toEqual(['danach: undefined'])
  await expect(work).resolves.toBe('abgebrochen')
  expect(never).not.toHaveBeenCalled()
})

it('endet mit dem Fenster und mit der Erweiterung; auch nach einem Fehler ist der Ordner frei', async () => {
  const tasks = createFolderTasks<object>()
  const window = new AbortController()
  const first = tasks.start(root, {}, window.signal, untilAborted)
  window.abort()
  await expect(first).resolves.toBe('abgebrochen')
  const second = tasks.start(root, {}, undefined, untilAborted)
  tasks.dispose()
  await expect(second).resolves.toBe('abgebrochen')
  await expect(tasks.start(root, {}, undefined, () => Promise.reject(new Error('x')))).rejects.toThrow('x')
  expect(tasks.of(root)).toBeUndefined()
  await tasks.cancel(root)
})
