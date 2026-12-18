import { EventEmitter, once } from 'node:events'
import { expect, it, vi } from 'vitest'
import type { WindowsPrint, WindowsPrintMessage } from '@src/main/adapters/platform/claude-print-process'

// Im selben Prozess nur den Nachrichtenkanal nachbilden. So prüft auch der
// Abdeckungslauf die Worker-Seite mit einem echten Kindprozess.
it('schickt erst nach der PID-Freigabe den Auftrag und danach nur die bestätigte Antwort', async () => {
  const messages: WindowsPrintMessage[] = []
  const port = Object.assign(new EventEmitter(), {
    close(): void {
      port.emit('closed')
    },
    postMessage(message: WindowsPrintMessage) {
      messages.push(message)
      if (message.kind === 'guard') {
        port.emit('message', { line: 'zu früh\n' })
        port.emit('message', { allowed: true })
      }
      if (message.kind === 'ready') {
        port.emit('message', { line: 'Antwort\n' })
        port.emit('message', { line: null })
      }
    }
  })
  const input: WindowsPrint = {
    kind: 'minimap.windows-print',
    guarded: true,
    interactive: true,
    file: process.execPath,
    args: ['-e', 'process.stdin.pipe(process.stdout)'],
    env: {},
    options: { stdin: 'Auftrag\n', deadline: Date.now() + 4000 }
  }
  const done = once(port, 'closed')
  vi.doMock('node:worker_threads', () => ({ parentPort: port, workerData: input }))
  try {
    await import('@src/main/adapters/platform/claude-print-process')
    await done
    expect(messages[0]).toEqual({ kind: 'guard', pid: expect.any(Number) })
    expect(messages[1]).toEqual({ kind: 'ready' })
    expect(messages.flatMap((row) => (row.kind === 'stdout' ? [row.text] : [])).join('')).toBe('Auftrag\nAntwort\n')
    expect(messages.filter((row) => row.kind === 'exited')).toHaveLength(1)
    expect(messages.at(-1)).toMatchObject({ kind: 'close', result: { exitCode: 0 } })
  } finally {
    vi.doUnmock('node:worker_threads')
  }
})
