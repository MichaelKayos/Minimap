import { once } from 'node:events'
import { Socket } from 'node:net'
import { spawn } from 'node-pty'
import { describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { ptyHost, type PtyMessage } from '@src/main/adapters/node-pty/win32/host'
import { DA1_ANSWER } from '@src/main/adapters/node-pty/win32/da1'
import { withSocketErrors } from '@src/main/adapters/node-pty/win32/socket-errors'
import { asObject } from '@src/shared/util/as-object'

const READY = 'pty bereit'
const PROGRAM = [
  "process.stdin.once('data', () => process.exit(3))",
  // Auch wenn der Test vorher scheitert, endet der eigene Prozess von selbst.
  'setTimeout(() => process.exit(9), 8000)',
  `console.log('${READY}')`
].join('; ')

type LiveTerminal = ReturnType<typeof spawn> & ReturnType<typeof withSocketErrors>

async function withTerminal(
  run: (pty: LiveTerminal, agent: Record<string, unknown>, output: Socket) => Promise<void>
): Promise<void> {
  const pty = withSocketErrors(spawn(process.execPath, ['-e', PROGRAM], { useConptyDll: true }))
  const agent = asObject(asObject(pty)['_agent'])
  const input = agent['inSocket']
  const output = agent['outSocket']
  const worker = asObject(agent['_conoutSocketWorker'])
  const dispose = worker['dispose']
  try {
    if (!(output instanceof Socket)) throw new Error('node-pty hat keinen ausgehenden Socket')
    await run(pty, agent, output)
  } finally {
    if (input instanceof Socket) input.destroy()
    if (output instanceof Socket) output.destroy()
    if (typeof dispose === 'function') dispose.call(worker)
  }
}

async function waitForOutput(pty: ReturnType<typeof spawn>): Promise<void> {
  let text = ''
  let answered = false
  const listener = pty.onData((data) => {
    text += data
    if (!answered && text.includes('\x1b[c')) {
      answered = true
      pty.write(DA1_ANSWER)
    }
  })
  try {
    await vi.waitFor(() => expect(text).toContain(READY), { timeout: 6000 })
  } finally {
    listener.dispose()
  }
}

/** Erst nach der Startausgabe anmelden. Die DA1-Abfrage hat der Test schon beantwortet. */
function watchHostExit(pty: LiveTerminal) {
  const exits: PtyMessage[] = []
  const host = ptyHost({
    spawn: () => pty,
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess: vi.fn(),
    batchMs: 5,
    send(message) {
      if (message.kind === 'exit') exits.push(message)
    }
  })
  host.handle({ kind: 'start', id: 1, file: process.execPath, args: ['-e', PROGRAM], options: {} })
  return exits
}

describe('Mitgeliefertes ConPTY (terminal/72)', () => {
  skipAllIf(process.platform !== 'win32', 'nur unter Windows: mitgeliefertes ConPTY')
  it('meldet das Socket-Ende, bevor der verspätete native Rückruf den Exit-Code setzt', async () => {
    await withTerminal(async (pty, agent, output) => {
      const notify = agent['_$onProcessExit']
      if (typeof notify !== 'function') throw new Error('node-pty erwartet keinen nativen Exit-Rückruf')
      let received!: (code: number) => void
      const result = new Promise<number>((resolve) => {
        received = resolve
      })
      const pending = vi.fn(received)
      const exits = vi.fn()
      const closed = vi.fn()
      // Nur den JavaScript-Teil des echten nativen Rückrufs zurückhalten.
      agent['_$onProcessExit'] = pending
      try {
        pty.onExit(exits)
        output.once('close', closed)
        await waitForOutput(pty)
        // Die Nachprüfung des Helfers erst nach dem echten Prozess-Rückruf freigeben.
        const reported = watchHostExit(pty)
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        const end = once(output, 'close')
        pty.write('\r')
        const [code] = await Promise.all([result, end])
        expect(closed).toHaveBeenCalledOnce()
        expect(exits).toHaveBeenCalledExactlyOnceWith({ exitCode: undefined, signal: undefined })
        expect(pending).toHaveBeenCalledExactlyOnceWith(3)
        expect(pty.readExitCode()).toBeUndefined()
        expect(reported).toEqual([])
        notify.call(agent, code)
        expect(agent['exitCode']).toBe(3)
        expect(pty.readExitCode()).toBe(3)
        vi.advanceTimersByTime(500)
        expect(reported).toMatchObject([{ kind: 'exit', id: 1, exitCode: 3 }])
        expect(exits).toHaveBeenCalledOnce()
      } finally {
        vi.useRealTimers()
        agent['_$onProcessExit'] = notify
      }
    })
  }, 20_000)

  it('meldet Code 3, wenn der Prozess-Code vor dem Schließen der Ausgabe vorliegt', async () => {
    await withTerminal(async (pty, agent, output) => {
      const exits = vi.fn()
      const closed = vi.fn()
      pty.onExit(exits)
      output.once('close', closed)
      await waitForOutput(pty)
      // Die Pipe kann noch Daten enthalten, nachdem Windows das Prozessende meldet.
      pty.pause()
      pty.write('\r')
      await vi.waitFor(() => expect(agent['exitCode']).toBe(3), { timeout: 6000 })
      expect(closed).not.toHaveBeenCalled()
      expect(exits).not.toHaveBeenCalled()
      pty.resume()
      await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce(), { timeout: 6000 })
      expect(exits).toHaveBeenCalledExactlyOnceWith({ exitCode: 3, signal: undefined })
    })
  }, 20_000)

  it('beobachtet Fehler an der echten Eingabe- und Ausgabeleitung getrennt', async () => {
    await withTerminal(async (pty, agent, output) => {
      const input = agent['inSocket']
      if (!(input instanceof Socket)) throw new Error('node-pty hat keinen eingehenden Socket')
      expect(input).not.toBe(output)
      const errors = vi.fn()
      const closed = vi.fn()
      pty.onError(errors)
      output.once('close', closed)
      await waitForOutput(pty)
      pty.write('\r')
      await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce(), { timeout: 6000 })

      // Die Leitungen sind echt. Die Fehler lösen wir gezielt aus, ohne den Prozess zu unterbrechen.
      const write = Object.assign(new Error('write EAGAIN'), { code: 'EAGAIN' })
      const read = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })
      input.emit('error', write)
      expect(errors).toHaveBeenCalledExactlyOnceWith(write)
      output.emit('error', read)
      expect(errors.mock.calls).toEqual([[write], [read]])
    })
  }, 20_000)
})
