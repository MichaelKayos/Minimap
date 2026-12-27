import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { setupHost } from './host-fakes'
import { withSocketErrors } from '@src/main/adapters/node-pty/win32/socket-errors'

describe('Leitungsfehler von node-pty (terminal/72)', () => {
  it('meldet write EAGAIN nur für die betroffene PTY, ohne den Helfer zu beenden', () => {
    const input = new EventEmitter()
    const first = withSocketErrors(Object.assign(new EventEmitter(), { _agent: { inSocket: input } }))
    const second = withSocketErrors(new EventEmitter())
    const error = Object.assign(new Error('write EAGAIN'), { code: 'EAGAIN' })
    const affected = vi.fn()
    const other = vi.fn()
    first.onError(affected)
    second.onError(other)
    input.emit('error', error)
    expect(affected).toHaveBeenCalledExactlyOnceWith(error)
    expect(other).not.toHaveBeenCalled()
  })

  it('übersteht ein bereits beendetes Terminal und einen Fehler beim Beenden', () => {
    const { start, ptys, sent } = setupHost()
    start(1)
    start(2)
    const error = new Error('write EAGAIN')
    ptys[0]!.end(3)
    ptys[0]!.fail(error)
    expect(ptys[0]!.kill).not.toHaveBeenCalled()
    ptys[1]!.kill.mockImplementation(() => {
      throw new Error('schon beendet')
    })
    ptys[1]!.fail(error)
    ptys[1]!.end(3)
    expect(sent.at(-1)).toMatchObject({ kind: 'exit', exitCode: 3, swallowed: { socket: 1, kill: 1 } })
  })

  it('zählt eine Größe für ein schon beendetes Terminal nicht als verschluckten Fehler (testarchitektur/85)', () => {
    const { host, sent, ptys, start } = setupHost()
    start(1)
    ptys[0]!.resize.mockImplementation(() => {
      throw new Error('Cannot resize a pty that has already exited')
    })
    host.handle({ kind: 'resize', id: 1, cols: 100, rows: 30 })
    ptys[0]!.output('x')
    ptys[0]!.end(0)
    expect(sent.at(-1)).toEqual({ kind: 'exit', id: 1, exitCode: 0, beforeOutput: false, killed: false })
  })

  it.each([3, 0, undefined, NaN, '3'])('prüft einen verspäteten Prozess-Code %j nur am Agenten dieser PTY', (code) => {
    vi.useFakeTimers()
    try {
      const { host, start, ptys, sent, killProcess } = setupHost()
      start(1)
      const pty = ptys[0]!
      const agent: { exitCode: unknown } = { exitCode: undefined }
      withSocketErrors(Object.assign(pty, { _agent: agent }))
      pty.output('letzte Zeile')
      pty.end(undefined)
      expect(sent.at(-1)).toMatchObject({ kind: 'data', data: 'letzte Zeile' })
      // Auch während der Nachprüfung bleibt der Prozess für kill unerreichbar.
      host.handle({ kind: 'force', id: 1 })
      expect(killProcess).not.toHaveBeenCalled()
      Object.assign(pty, { _agent: { exitCode: 42 } })
      agent.exitCode = code
      vi.advanceTimersByTime(500)
      expect(sent.filter((m) => m.kind === 'exit')).toEqual([
        { kind: 'exit', id: 1, exitCode: Number.isInteger(code) ? code : undefined, killed: false, beforeOutput: false }
      ])
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('beobachtet die Ausgabe auch ohne getrennte Eingabeleitung', () => {
    const pty = withSocketErrors(new EventEmitter())
    const listener = vi.fn()
    pty.onError(listener)
    pty.emit('error', new Error('read ECONNRESET'))
    expect(listener).toHaveBeenCalledOnce()
  })
})
