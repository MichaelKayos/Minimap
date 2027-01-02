/**
 * Die Route „fortsetzen“ (`sessions.resume`): Wer sie hält, wer sie fortsetzt und
 * wann die Liste neu geht. Das Fortsetzen selbst ist ersetzt (`sessions/resume.test.ts`).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import type { ResumeSessionResult } from '@src/shared/session'
import { routeSessions, type SessionsDependencies } from '@src/main/ipc/routes/sessions'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage, wid } from '@tests/fakes/connection'
import type { ConnectionId } from '@src/shared/brands'

const resumeSession = vi.hoisted(() => vi.fn())
vi.mock('@src/main/sessions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@src/main/sessions')>()),
  sessionControl: { resume: resumeSession }
}))

const asking = { ...fakePage(1), isClosed: () => false } as unknown as Page
const other = { ...fakePage(2), isClosed: () => false, send: vi.fn() } as unknown as Page

function setup(owner: Page | undefined, resuming: ConnectionId | undefined) {
  const list = { sessionInEnvironment: vi.fn().mockResolvedValue(true), schedulePush: vi.fn() }
  const environment = { path: '/a', name: 'a' }
  const registry = { environmentOf: () => environment, focusPage: vi.fn() }
  const terminals = { terminalOwner: vi.fn(() => owner), resumingWindow: () => resuming }
  const scopes = createConnectionScopes(vi.fn())
  const dependencies = {
    resume: {},
    list,
    registry,
    scopes,
    terminals,
    quit: { askStop: async () => false }
  } as unknown as SessionsDependencies
  const route = routeHarness<Page>((router) => routeSessions(router, dependencies))
  return { list, registry, environment, scopes, terminals, call: () => route.call(sessions.resume, 's1', asking) }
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

  it.each(['unverändert', 'Neuladen', 'Ordnerwechsel'] as const)(
    'setzt nach Ende des entfernten Besitzers nur im aktuellen fragenden Bereich fort (%s)',
    async (change) => {
      resumeSession.mockResolvedValue({ outcome: 'resumed' } satisfies ResumeSessionResult)
      const { call, list, environment, scopes, terminals } = setup(other, undefined)
      let allow!: (allowed: boolean) => void
      list.sessionInEnvironment.mockReturnValueOnce(new Promise<boolean>((resolve) => (allow = resolve)))
      const result = call()
      expect(list.sessionInEnvironment).toHaveBeenCalledExactlyOnceWith('/a', 's1')

      terminals.terminalOwner.mockReturnValue(undefined)
      if (change === 'Neuladen') {
        scopes.endScopeOf(asking, 'reload')
        scopes.scopeOf(asking)
      }
      if (change === 'Ordnerwechsel') environment.path = '/b'
      allow(true)

      expect(await result).toEqual({ outcome: change === 'unverändert' ? 'resumed' : 'elsewhere' })
      if (change !== 'unverändert') {
        expect(resumeSession).not.toHaveBeenCalled()
        expect(list.schedulePush).not.toHaveBeenCalled()
      } else {
        expect(resumeSession).toHaveBeenCalledExactlyOnceWith(
          'terminal',
          {},
          '/a',
          's1',
          asking,
          expect.objectContaining({ window: asking })
        )
        expect(list.schedulePush).toHaveBeenCalledOnce()
      }
    }
  )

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
    expect(resumeSession).toHaveBeenCalledWith(
      'terminal',
      {},
      '/a',
      's1',
      asking,
      expect.objectContaining({ window: asking })
    )
    expect(list.schedulePush).toHaveBeenCalledOnce()
    expect(registry.focusPage).not.toHaveBeenCalled()
  })

  it('meldet auch ein laufendes Fortsetzen im anderen Fenster ohne Fokuswechsel', async () => {
    resumeSession.mockResolvedValue({ outcome: 'elsewhere' } satisfies ResumeSessionResult)
    const { call, registry, list } = setup(undefined, wid(7))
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
