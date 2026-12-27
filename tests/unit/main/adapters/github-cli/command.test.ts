/** `systemGh` mit einem Ersatz für das Programm: Der Abbruch erreicht den Prozess und wird nie zur Ausnahme. */
import { afterEach, expect, it, vi } from 'vitest'

const execFile = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', async (original) => {
  const { promisify } = await import('node:util')
  return {
    ...(await original<typeof import('node:child_process')>()),
    execFile: Object.assign(vi.fn(), { [promisify.custom]: execFile })
  }
})
vi.mock('node:fs', async (original) => ({
  ...(await original<typeof import('node:fs')>()),
  statSync: () => ({ isFile: () => true })
}))
afterEach(() => vi.unstubAllEnvs())

it('beendet gh mit dem Signal und meldet den Abbruch als fehlende Antwort', async () => {
  vi.stubEnv('ProgramFiles', 'C:\\Programme')
  execFile.mockImplementation(
    (_file: string, _args: string[], { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  )
  const { systemGh } = await import('@src/main/adapters/github-cli/command')
  const stop = new AbortController()
  const answer = systemGh(['api', 'user'], stop.signal)
  expect(execFile).toHaveBeenCalledOnce()
  stop.abort()
  expect(await answer).toBeUndefined()
})
