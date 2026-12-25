/** Warum `az` gar nicht erst lief (azure-devops/02), mit einem Ersatz für `spawn`: Die Codes unterscheiden sich je System. */
import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { runAz } from '@src/main/adapters/azure-cli/run'

vi.mock('node:child_process', () => ({ spawn: vi.fn() }))

const run = () =>
  runAz({ file: 'az', before: [] }, ['version'], {
    system: 'linux',
    cwd: '/heim',
    env: {},
    signal: new AbortController().signal,
    timeoutMs: 1_000
  })
const failure = (code: string) => Object.assign(new Error(code), { code })

it.each([
  ['ENOENT', 'program-missing'],
  ['EACCES', 'unavailable'],
  ['UNKNOWN', 'unavailable']
])('%s ist „%s“, ob gemeldet oder geworfen', async (code, reason) => {
  vi.mocked(spawn).mockImplementationOnce(() => {
    const child = Object.assign(new EventEmitter(), { pid: undefined, stdout: null, stderr: null })
    queueMicrotask(() => child.emit('error', failure(code)))
    return child as unknown as ChildProcess
  })
  expect(await run()).toEqual({ reason })
  vi.mocked(spawn).mockImplementationOnce(() => {
    throw failure(code)
  })
  expect(await run()).toEqual({ reason })
})
