import { it, expect, vi } from 'vitest'
import { createRpc } from '@src/main/adapters/codex/rpc'

it('erkennt Verbindungsverlust und ignoriert verspätete Meldungen', async () => {
  const observe = vi.fn()
  let receive!: (line: string) => void
  let end!: () => void
  const rpc = createRpc(
    {
      send: vi.fn(),
      exited: Promise.resolve(),
      claim: vi.fn(),
      markWriter: vi.fn(),
      close: vi.fn(),
      listen(line, stop) {
        receive = line
        end = stop
      }
    },
    observe
  )
  const result = rpc.call('turn/start', {})
  end()
  receive(JSON.stringify({ id: 1, result: {} }))
  receive(JSON.stringify({ method: 'turn/completed', params: {} }))
  expect(await result).toEqual({ reason: 'connection-lost' })
  expect(observe.mock.calls).toEqual([[null]])
})
