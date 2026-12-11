/**
 * Die Route „fortsetzen“ (`sessions.resume`): Wer sie hält, wer sie fortsetzt und
 * wann die Liste neu geht. Das Fortsetzen selbst ist ersetzt (`sessions/resume.test.ts`).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import type { ResumeSessionResult } from '@src/shared/session'
import { routeSessions, type SessionsDependencies } from '@src/main/ipc/routes/sessions'
import { createWindowScopes } from '@src/main/page/window-scope'
import type { Page } from '@src/main/ports/page'
import { routeHarness } from '@tests/support/route-harness'

const resumeSession = vi.hoisted(() => vi.fn())
vi.mock('@src/main/sessions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@src/main/sessions')>()),
  resumeSession
}))

const asking = { id: 1, isDestroyed: () => false } as unknown as Page
const other = { id: 2, isDestroyed: () => false, send: vi.fn() } as unknown as Page

function setup(owner: Page | undefined, resuming: number | undefined) {
  const list = { sessionInEnvironment: vi.fn().mockResolvedValue(true), schedulePush: vi.fn() }
  const registry = { environmentOf: () => ({ path: '/a', name: 'a' }), focusPage: vi.fn() }
  const terminals = { terminalOwner: () => owner, resumingWindow: () => resuming }
  const scopes = createWindowScopes(vi.fn())
  const dependencies = { resume: {}, list, registry, scopes, terminals } as unknown as SessionsDependencies
  const route = routeHarness<Page>((router) => routeSessions(router, dependencies))
  return { list, registry, call: () => route.call(sessions.resume, 's1', asking) }
}

beforeEach(() => resumeSession.mockReset())

describe('sessions.resume', () => {
  it('meldet das andere Fenster, ohne es ungefragt nach vorn zu bringen', async () => {
    const { call, registry, list } = setup(other, undefined)
    expect(await call()).toEqual({ outcome: 'elsewhere' })
    expect(registry.focusPage).not.toHaveBeenCalled()
    expect(resumeSession).not.toHaveBeenCalled()
    expect(list.schedulePush).not.toHaveBeenCalled()
  })

  it('meldet „resumed“, wenn das fragende Fenster die Session schon hält', async () => {
    const { call, list } = setup(asking, undefined)
    expect(await call()).toEqual({ outcome: 'resumed' })
    expect(resumeSession).not.toHaveBeenCalled()
    expect(list.schedulePush).not.toHaveBeenCalled()
  })

  it('setzt eine freie Session fort und stößt die Liste neu an', async () => {
    resumeSession.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
    const { call, list, registry } = setup(undefined, undefined)
    expect(await call()).toEqual({ outcome: 'resumed' })
    expect(resumeSession).toHaveBeenCalledWith({}, '/a', 's1', asking)
    expect(list.schedulePush).toHaveBeenCalledOnce()
    expect(registry.focusPage).not.toHaveBeenCalled()
  })

  it('meldet auch ein laufendes Fortsetzen im anderen Fenster ohne Fokuswechsel', async () => {
    resumeSession.mockResolvedValue({ outcome: 'elsewhere' } satisfies ResumeSessionResult)
    const { call, registry, list } = setup(undefined, 7)
    expect(await call()).toEqual({ outcome: 'elsewhere' })
    expect(registry.focusPage).not.toHaveBeenCalled()
    expect(list.schedulePush).toHaveBeenCalledOnce()
  })

  it('lässt es dabei, wenn niemand die Session fortsetzt, obwohl „elsewhere“ kam', async () => {
    resumeSession.mockResolvedValue({ outcome: 'elsewhere' } satisfies ResumeSessionResult)
    const { call, registry } = setup(undefined, undefined)
    await call()
    expect(registry.focusPage).not.toHaveBeenCalled()
  })
})
