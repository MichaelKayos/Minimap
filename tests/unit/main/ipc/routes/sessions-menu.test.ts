import { describe, expect, it, vi } from 'vitest'
import { routeSessions, type SessionsDependencies } from '@src/main/ipc/routes/sessions'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { sessions } from '@src/shared/contract/sessions'
import type { SessionMenuEntry } from '@src/shared/session'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const entries = [
  { action: 'session-rename', label: 'Umbenennen', enabled: true },
  { action: 'session-stop', label: 'Beenden', enabled: false }
] satisfies SessionMenuEntry[]

function setup() {
  const sender = {
    ...fakePage(1),
    send: vi.fn(),
    isClosed: () => false,
    isCrashed: () => false,
    isLoading: () => false
  }
  const scopes = createConnectionScopes(vi.fn())
  let choose!: (action: SessionMenuEntry['action']) => void
  const choice = new Promise<SessionMenuEntry['action']>((resolve) => (choose = resolve))
  const menus = { popup: vi.fn().mockReturnValueOnce(choice).mockResolvedValue(undefined) }
  const dependencies = {
    scopes,
    menus,
    list: {},
    registry: {},
    log: { error: vi.fn() }
  } as unknown as SessionsDependencies
  const route = routeHarness<typeof sender>((router) => routeSessions(router, dependencies))
  const show = (sessionId: string) => route.send(sessions.showMenu, { sessionId, entries }, sender)
  return { choice, choose, scopes, sender, menus, show }
}

describe('sessions.showMenu', () => {
  it.each([
    { event: 'Neuladen', how: 'reload' },
    { event: 'Fensterende', how: undefined }
  ] as const)('schickt die verzögerte Wahl nach $event nicht mehr', async ({ how }) => {
    const { choice, choose, scopes, sender, show } = setup()
    const original = scopes.scopeOf(sender)
    show('s1')

    scopes.endScopeOf(sender, how)
    if (how === 'reload') expect(scopes.scopeOf(sender)).not.toBe(original)
    choose('session-rename')
    await choice

    expect(sender.send).not.toHaveBeenCalled()
  })

  it('schickt die Wahl für die ursprüngliche Session genau einmal, auch wenn schon ein anderes Menü öffnet', async () => {
    const { choice, choose, sender, menus, show } = setup()
    show('s1')
    show('s2')
    choose('session-rename')
    await choice

    expect(menus.popup).toHaveBeenNthCalledWith(1, sender, [
      { id: 'session-rename', label: 'Umbenennen', enabled: true },
      { id: 'session-stop', label: 'Beenden', enabled: false }
    ])
    expect(sender.send).toHaveBeenCalledExactlyOnceWith(sessions.menuChosen.channel, {
      sessionId: 's1',
      action: 'session-rename'
    })
  })
})
