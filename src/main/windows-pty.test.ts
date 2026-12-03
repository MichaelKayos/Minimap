import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'

const child = vi.hoisted(() => ({ current: undefined as undefined | (EventEmitter & { postMessage: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }) }))
vi.mock('electron', () => ({
  utilityProcess: {
    fork: () => {
      const process = Object.assign(new EventEmitter(), { postMessage: vi.fn(), kill: vi.fn() })
      child.current = process
      return process
    }
  }
}))
vi.mock('./windows-pty-process?modulePath', () => ({ default: 'helper.js' }))

const { spawnWindowsPty } = await import('./windows-pty')

it('beendet beim zweiten kill den Helfer, nicht noch einmal die PTY', () => {
  const pty = spawnWindowsPty('claude', [], {})
  const helper = child.current!
  helper.emit('message', { kind: 'started' })

  pty.kill()
  pty.kill()

  const kills = helper.postMessage.mock.calls.filter(([message]) => (message as { kind: string }).kind === 'kill')
  expect(kills).toHaveLength(1)
  expect(helper.kill).toHaveBeenCalledOnce()
})
