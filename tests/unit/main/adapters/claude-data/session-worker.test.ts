/** Der Worker eines weiteren Kontos (mehrere-konten/03, R1): jede Anfrage geht an den gleichnamigen Aufruf des SDK. */
import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import type { StoreReply, StoreRequest } from '@src/main/adapters/claude-data/session-worker'
import { sid } from '@tests/fakes/session-id'

const { port, agentSdk } = vi.hoisted(() => ({
  port: { on: vi.fn(), postMessage: vi.fn() },
  agentSdk: { listSessions: vi.fn(), getSessionInfo: vi.fn(), renameSession: vi.fn(), archiveSession: vi.fn() }
}))
vi.mock('node:worker_threads', () => ({ parentPort: port }))
vi.mock('@src/main/adapters/claude-data/session-store', () => ({ agentSdk }))

const id = sid('0c0ffee0-0000-4000-8000-000000000001')

it('beantwortet jede Anfrage mit dem Aufruf des SDK und nennt einen Fehler als Text', async () => {
  const messages = new EventEmitter()
  port.on.mockImplementation((name: string, heard: (request: StoreRequest) => void) => messages.on(name, heard))
  await import('@src/main/adapters/claude-data/session-worker')
  const ask = async (request: StoreRequest): Promise<StoreReply> => {
    const answered = new Promise<StoreReply>((resolve) => port.postMessage.mockImplementationOnce(resolve))
    messages.emit('message', request)
    return answered
  }
  agentSdk.listSessions.mockResolvedValue([{ sessionId: id }])
  agentSdk.getSessionInfo.mockResolvedValue({ sessionId: id })
  agentSdk.renameSession.mockResolvedValue(undefined)
  agentSdk.archiveSession.mockRejectedValueOnce(new Error('nicht gefunden')).mockRejectedValueOnce('weg')

  expect(await ask({ id: 1, op: 'listSessions', args: [] })).toEqual({ id: 1, value: [{ sessionId: id }] })
  expect(await ask({ id: 2, op: 'getSessionInfo', args: [id] })).toEqual({ id: 2, value: { sessionId: id } })
  expect(await ask({ id: 3, op: 'renameSession', args: [id, 'Neu', '/repo'] })).toEqual({ id: 3, value: undefined })
  expect(await ask({ id: 4, op: 'archiveSession', args: [id, '/repo'] })).toEqual({ id: 4, error: 'nicht gefunden' })
  expect(await ask({ id: 5, op: 'archiveSession', args: [id, '/repo'] })).toEqual({ id: 5, error: 'weg' })
  expect(agentSdk.getSessionInfo).toHaveBeenCalledExactlyOnceWith(id)
  expect(agentSdk.renameSession).toHaveBeenCalledExactlyOnceWith(id, 'Neu', '/repo')
  expect(agentSdk.archiveSession).toHaveBeenCalledWith(id, '/repo')
})
