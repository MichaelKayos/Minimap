import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { terminalAccess } from '@src/main/ipc/routes/remote-terminal'
import { page } from './native-harness'

it('sendet nur an die noch geöffnete Eingabe und lehnt Befehle und doppelte Eingaben ab', async () => {
  const environment = { path: absolutePath('/repo'), name: 'Repo' }
  const owner = page(1)
  let attached = true
  let value = ''
  const screen = async () => {
    const line = '─'.repeat(30)
    return {
      rows: [line, '❯ ' + value, line].map((text) => ({ text, solid: text })),
      cursorRow: 1,
      cursorColumn: 2 + value.length
    }
  }
  const write = vi.fn((data: string) => {
    value = data === '\r' ? '' : data.slice(6, -6)
    return true
  })
  const listed = async () => ({ location: 'background' as const, status: 'free' as const })
  const terminal = terminalAccess({
    profile: 'test',
    registry: { environmentPages: () => [{ page: owner, environment }] },
    permitted: () => true,
    list: {
      environmentList: async () => ({ sessions: [], revision: 0 }),
      listedNow: listed,
      listedAfresh: listed,
      sessionInEnvironment: async () => true
    },
    terminals: {
      terminalOwner: () => (attached ? owner : undefined),
      terminalForInput: () => ({ screen, write }),
      isChanging: () => false,
      beginPrompt: () => true,
      endPrompt: () => {}
    }
  })
  const access = terminal({ id: sid('a'), cwd: '/repo', archived: false, lastActivity: 1 }, environment, () => true)
  const state = await access.read()
  expect(state?.writable).toBe(true)
  expect(await access.send('/exit', state!.sequence)).toBe(false)
  expect(await access.send('Weiter', state!.sequence)).toBe(true)
  expect(await access.send('Weiter', state!.sequence)).toBe(false)
  const next = await access.read()
  value = 'Lokal'
  expect(await access.act({ id: 'a', decision: 'key', key: 'enter', sequence: next!.sequence })).toBe(false)
  const updated = await access.read()
  expect(await access.act({ id: 'a', decision: 'key', key: 'escape', sequence: updated!.sequence })).toBe(true)
  attached = false
  expect(await access.send('Falsch', next!.sequence)).toBe(false)
  expect(await access.read()).toMatchObject({ writable: false, turns: [{ prompt: '', answer: '' }] })
  expect(write.mock.calls).toEqual([['\x1b[200~Weiter\x1b[201~'], ['\r'], ['\x1b']])
})
