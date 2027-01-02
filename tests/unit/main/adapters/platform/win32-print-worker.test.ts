import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import type { WindowsPrintMessage } from '@src/main/adapters/platform/claude-print-process'
import { createWindowsPlatform } from '@src/main/adapters/platform/win32'

// Auch auf macOS den Nachrichtenweg prüfen, ohne einen Windows-Prozess zu starten.
const channel = vi.hoisted(() => ({ send: vi.fn(), receive: vi.fn<(message: WindowsPrintMessage) => void>() }))
vi.mock('node:worker_threads', async (original) => ({
  ...(await original<typeof import('node:worker_threads')>()),
  Worker: class extends EventEmitter {
    postMessage = channel.send
    constructor() {
      super()
      channel.receive.mockImplementation((message) => this.emit('message', message))
    }
  }
}))

function launch(mayStart?: () => Promise<boolean>) {
  const platform = createWindowsPlatform({
    find: () => ({ found: 'claude.exe', file: 'claude.exe', prefixArgs: [] }),
    exists: () => true,
    run: vi.fn(),
    findGit: () => undefined,
    runGit: vi.fn()
  })
  const controller = new AbortController()
  const onInput = vi.fn<(write: (line: string | null) => boolean) => void>()
  const stdout = vi.fn()
  channel.send.mockClear()
  const result = platform.printClaude!(
    [],
    { stdin: '', signal: controller.signal, deadline: Date.now() + 1000, onInput, mayStart },
    stdout
  )
  return { controller, onInput, stdout, result }
}

it('trennt eine geschlossene Eingabe von noch eintreffender Ausgabe', async () => {
  const { onInput, stdout, result } = launch()
  channel.receive({ kind: 'ready' })
  const write = onInput.mock.calls[0]![0]
  expect(write('eins\n')).toBe(true)
  channel.receive({ kind: 'input-closed' })
  expect(write('zwei\n')).toBe(false)
  expect(channel.send).toHaveBeenCalledExactlyOnceWith({ line: 'eins\n' })
  channel.receive({ kind: 'stdout', text: 'Ausgabe' })
  channel.receive({ kind: 'close', result: { exitCode: 0, stderr: '' } })
  expect(stdout).toHaveBeenCalledExactlyOnceWith('Ausgabe')
  expect(await result).toEqual({ exitCode: 0, stderr: '' })
})

it('öffnet bei verspäteter Bereitschaft nach Abbruch keine Eingabe', async () => {
  const { controller, onInput, result } = launch()
  controller.abort()
  channel.receive({ kind: 'ready' })
  channel.receive({ kind: 'close', result: { reason: 'canceled' } })
  expect(channel.send).toHaveBeenCalledExactlyOnceWith(null)
  expect(onInput).not.toHaveBeenCalled()
  expect(await result).toEqual({ reason: 'canceled' })
})

it('beauftragt nach Entzug des Profilrechts keinen Windows-Worker', async () => {
  channel.receive.mockReset()
  const mayStart = vi.fn(async () => false)
  const { result } = launch(mayStart)
  expect(await result).toEqual({ reason: 'canceled' })
  expect(mayStart).toHaveBeenCalledOnce()
  expect(channel.receive.getMockImplementation()).toBeUndefined()
})
