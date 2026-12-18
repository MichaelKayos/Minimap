import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { createWindowsPlatform } from '@src/main/adapters/platform/win32'
import type { WindowsPrintMessage } from '@src/main/adapters/platform/claude-print-process'
import type { ClaudePrintOptions } from '@src/main/ports/claude-cli'

// Nur den Transport ersetzen. Die Windows-Nachrichtenfolge gilt auch im Test auf macOS.
const transport = vi.hoisted(() => ({ start: vi.fn() }))
vi.mock('node:worker_threads', async (original) => ({
  ...(await original<typeof import('node:worker_threads')>()),
  Worker: class {
    constructor() {
      return transport.start()
    }
  }
}))

function setup(beforeInput?: ClaudePrintOptions['beforeInput']) {
  const worker = Object.assign(new EventEmitter(), { postMessage: vi.fn() })
  transport.start.mockReturnValueOnce(worker)
  const print = createWindowsPlatform({
    find: () => ({ found: 'claude.exe', file: 'claude.exe', prefixArgs: [] }),
    exists: () => true,
    run: vi.fn(),
    findGit: () => undefined,
    runGit: vi.fn()
  }).printClaude!
  const controller = new AbortController()
  const output = vi.fn()
  const onInput = vi.fn<(write: (line: string | null) => boolean) => void>()
  const result = print(
    [],
    {
      signal: controller.signal,
      stdin: 'Start\n',
      deadline: Date.now() + 5000,
      onInput,
      ...(beforeInput && { beforeInput })
    },
    output
  )
  const receive = (message: WindowsPrintMessage) => worker.emit('message', message)
  return { receive, result, controller, onInput, output, post: worker.postMessage, worker }
}

it('gibt eine Belegung nur nach dem Ende des Kindes frei, nie beim Verlust des Workers', async () => {
  const release = vi.fn()
  const beforeInput = vi.fn(async (_pid: number | undefined, exited: Promise<void>) => {
    void exited.then(release)
    return true
  })
  const { receive, result, worker, post } = setup(beforeInput)
  receive({ kind: 'guard', pid: 42 })
  expect(post).not.toHaveBeenCalled()
  await Promise.resolve()
  expect(beforeInput).toHaveBeenCalledExactlyOnceWith(42, expect.any(Promise))
  expect(post).toHaveBeenCalledExactlyOnceWith({ allowed: true })
  worker.emit('exit', 1)
  expect(await result).toEqual({ reason: 'unclear' })
  expect(release).not.toHaveBeenCalled()
})

it('verwirft eine verspätete Freigabe und wartet bei Abbruch auf die Exit-Meldung', async () => {
  const release = vi.fn()
  const { receive, result, controller, post } = setup(async (_pid, exited) => {
    void exited.then(release)
    return true
  })
  receive({ kind: 'guard', pid: 42 })
  controller.abort()
  await Promise.resolve()
  expect(post.mock.calls).toEqual([[null], [{ allowed: false }]])
  expect(release).not.toHaveBeenCalled()
  receive({ kind: 'exited' })
  receive({ kind: 'close', result: { reason: 'canceled' } })
  await result
  expect(release).toHaveBeenCalledOnce()
})

it('gibt Antworten erst bei Bereitschaft weiter und sperrt den Eingang vor der letzten Ausgabe', async () => {
  const { receive, result, controller, onInput, output, post } = setup()
  expect(onInput).not.toHaveBeenCalled()
  receive({ kind: 'ready' })
  const write = onInput.mock.calls[0]![0]
  expect(write('Antwort\n')).toBe(true)
  expect(post).toHaveBeenCalledWith({ line: 'Antwort\n' })
  receive({ kind: 'input-closed' })
  expect(write('zu spät\n')).toBe(false)
  receive({ kind: 'stdout', text: 'Ende' })
  expect(output).toHaveBeenCalledWith('Ende')
  receive({ kind: 'close', result: { exitCode: 0, stderr: '' } })
  expect(await result).toEqual({ exitCode: 0, stderr: '' })
  controller.abort()
  expect(post).toHaveBeenCalledOnce()
})

it('öffnet bei verspäteter Bereitschaft nach Abbruch keinen Kanal für Freigaben', async () => {
  const { receive, result, controller, onInput, post } = setup()
  controller.abort()
  receive({ kind: 'ready' })
  expect(onInput).not.toHaveBeenCalled()
  expect(post).toHaveBeenCalledExactlyOnceWith(null)
  receive({ kind: 'close', result: { reason: 'canceled' } })
  expect(await result).toEqual({ reason: 'canceled' })
})
