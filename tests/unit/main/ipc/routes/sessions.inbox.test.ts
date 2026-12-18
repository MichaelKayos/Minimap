/**
 * Die kurzlebigen Sessions der Inbox gehören dem Zusteller: Ein Fenster setzt sie nicht fort und
 * hängt sich nicht an sie an. Früher E2E (alter Fall 43-agent-inbox-verlauf), nach unten
 * gezogen mit testing/50.
 */
import { describe, expect, it, vi } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import { routeSessions, type SessionsDependencies } from '@src/main/ipc/routes/sessions'
import { createWindowScopes } from '@src/main/page/window-scope'
import type { Page } from '@src/main/ports/page'
import { routeHarness } from '@tests/support/route-harness'
import { aid, sid } from '@tests/fakes/session-id'
import { world } from './terminal-route-harness'

const resumeSession = vi.hoisted(() => vi.fn())
vi.mock('@src/main/sessions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@src/main/sessions')>()),
  resumeSession
}))

const asking = { id: 1, isDestroyed: () => false, send: vi.fn() } as unknown as Page
const inboxSession = sid('inbox-turn')

describe('Sessions der Inbox', () => {
  it('setzt ein Fenster nicht fort', async () => {
    const list = {
      isInboxSession: vi.fn(async (id: string) => id === inboxSession),
      sessionInEnvironment: vi.fn().mockResolvedValue(true),
      schedulePush: vi.fn()
    }
    const dependencies = {
      resume: {},
      list,
      registry: { environmentOf: () => ({ path: '/a', name: 'a' }), focusPage: vi.fn() },
      scopes: createWindowScopes(vi.fn()),
      terminals: { terminalOwner: vi.fn(() => undefined), resumingWindow: () => undefined }
    } as unknown as SessionsDependencies
    const route = routeHarness<Page>((router) => routeSessions(router, dependencies))
    expect(await route.call(sessions.resume, inboxSession, asking)).toMatchObject({ outcome: 'failed' })
    expect(resumeSession).not.toHaveBeenCalled()
  })

  it('hängt kein Fenster an, auch wenn sie im Hintergrund gelistet ist', async () => {
    const app = world()
    Object.assign(app.sessions, { isInboxSession: vi.fn(async (id: string) => id === inboxSession) })
    app.sessions.listedNow.mockResolvedValue({ attachId: aid('inbox') })
    expect(await app.attach(inboxSession, asking)).toMatchObject({ ok: false })
    expect(app.ptys.spawned).toHaveLength(0)
  })
})
