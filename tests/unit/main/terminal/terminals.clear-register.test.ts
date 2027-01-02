import { expect, it, vi } from 'vitest'
import { testSessionRegister } from '@tests/fakes/session-service'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { testTerminals } from '@tests/fakes/terminal-registry'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'
import { absolutePath } from '@src/shared/brands'
import { window, log, platform, settle, attached } from './terminals.testutil'

it('wartet nach /clear beim ersten Anhängen auf das Ende des Vorgängers und hält den Zaun', async () => {
  const book = testSessionRegister({ read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) }, log)
  const fake = fakePtyPort()
  const scopes = createConnectionScopes(vi.fn())
  const ownership = book.ownership
  const t = testTerminals({
    attachSession: () => platform.claudeTerminal(['attach', 'x']),
    pty: fake.port,
    log,
    scopeOf: scopes.scopeOf,
    ownership
  })
  try {
    const page = window()
    const cwd = absolutePath('/a')
    book.project(cwd, { id: sid('alt'), cwd, status: 'free', lastActivity: 1, archived: false })
    const attachId = checkedAttachId('abc')
    const at = (id: string) =>
      t.attachSession(sid(id), { cols: 80, rows: 24 }, page, {
        lookUp: async () => attachId,
        check: async () => ({ id: sid(id), attachId, cwd })
      })
    expect(await at('alt')).toEqual(attached)
    book.moved(sid('alt'), sid('neu'))
    t.clearedTerminal(sid('alt'), sid('neu'))
    await settle()
    const result = at('neu')
    await settle()
    expect(fake.spawned).toHaveLength(1)
    expect(ownership.reserve(sid('neu'), 'agent')).toBeUndefined()
    fake.spawned[0]!.exit()
    expect(await result).toEqual(attached)
    expect(fake.spawned).toHaveLength(2)
    expect(ownership.reserve(sid('alt'), 'agent')).toBeUndefined()
  } finally {
    scopes.dispose()
    fake.port.shutdown()
  }
})
