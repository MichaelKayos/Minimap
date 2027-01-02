import { expect, it, vi } from 'vitest'
import { createSessionInput } from '@src/main/terminal/session-input'
import { tid } from '@tests/fakes/terminal-id'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'

it('erkennt nur angenommene Nutzereingaben aus dem Fenster oder vom Gerät', () => {
  const sessionId = sid('chat')
  const owner = fakePage(1)
  const attachment = { owner, terminalId: tid(1) }
  const written = vi.fn()
  const effects = [{ kind: 'write', pty: 1, data: 'Hallo' }] as const
  const input = createSessionInput(
    { attachedRuntime: () => attachment, screens: { ask: vi.fn() }, dispatchTerminal: () => effects },
    written
  )
  const event = { type: 'write', sessionId, owner: owner.id, data: 'Hallo' } as const
  input.note({ type: 'terminal', event }, [])
  input.note({ type: 'terminal', event: { ...event, data: '\x1b[2;4R' } }, effects)
  input.access.terminalForInput(sessionId)?.write('automatisch')
  expect(written).not.toHaveBeenCalled()
  input.note({ type: 'terminal', event }, effects)
  expect(written).toHaveBeenCalledWith(sessionId)
  input.access.terminalForInput(sessionId, 'device')?.write('Hallo')
  expect(written).toHaveBeenCalledTimes(2)
})
