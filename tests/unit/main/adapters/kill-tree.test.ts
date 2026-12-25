import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { killTree } from '@src/main/adapters/kill-tree'

vi.mock('node:child_process', () => ({ spawn: vi.fn() }))
afterEach(() => vi.restoreAllMocks())

const childOf = (pid?: number) => ({ pid, kill: vi.fn() }) as unknown as ChildProcess

it('Windows: taskkill aus dem Systemordner, nie über den PATH; geht es nicht, endet wenigstens der Prozess', () => {
  const taskkill = new EventEmitter()
  vi.mocked(spawn).mockReturnValue(taskkill as ChildProcess)
  const child = childOf(42)
  killTree('win32', child, 'D:\\Windows')
  expect(vi.mocked(spawn).mock.calls[0]?.slice(0, 2)).toEqual([
    'D:\\Windows\\System32\\taskkill.exe',
    ['/pid', '42', '/T', '/F']
  ])
  taskkill.emit('error', new Error('fehlt'))
  expect(child.kill).toHaveBeenCalledOnce()
})

it('macOS und Linux: die ganze Prozessgruppe; eine schon beendete ist kein Fehler', () => {
  const kill = vi.spyOn(process, 'kill').mockImplementation(() => {
    throw new Error('ESRCH')
  })
  killTree('linux', childOf(42))
  expect(kill).toHaveBeenCalledWith(-42, 'SIGKILL')
  killTree('linux', childOf())
  expect(kill).toHaveBeenCalledOnce()
})
