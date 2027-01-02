/** Rückfragen beim Fortsetzen sind an den aktuellen Seitenaufruf und die Zuständigkeit gebunden. */
import { expect, it, vi } from 'vitest'
import { sessionDecision } from '@src/main/ipc/routes/session-decision'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { messages } from '@src/shared/i18n/current'
import { fakePage } from '@tests/fakes/connection'

it('verwirft nach dem Neuladen die alte Entscheidung auch bei gleicher Fensterkennung', () => {
  const page = fakePage(1)
  const { scopeOf, endScopeOf } = createConnectionScopes(vi.fn())
  const current = vi.fn(() => true)
  const ask = vi.fn(async () => true)
  const decision = sessionDecision(page, scopeOf, current, ask)!
  expect(decision.current()).toBe(true)
  endScopeOf(page, 'reload')
  expect(sessionDecision(page, scopeOf, current, ask)!.current()).toBe(true)
  expect(decision.current()).toBe(false)
  expect(ask).not.toHaveBeenCalled()
})

it.each(['closed', 'loading', 'crashed', 'other'] as const)('verliert die Zuständigkeit bei %s', (reason) => {
  const page = fakePage(1)
  const { scopeOf } = createConnectionScopes(vi.fn())
  const current = vi.fn(() => true)
  const decision = sessionDecision(page, scopeOf, current, async () => true)!
  if (reason === 'closed') page.close()
  if (reason === 'loading') vi.spyOn(page, 'isLoading').mockReturnValue(true)
  if (reason === 'crashed') vi.spyOn(page, 'isCrashed').mockReturnValue(true)
  if (reason === 'other') current.mockReturnValue(false)
  expect(decision.current()).toBe(false)
  expect(current).toHaveBeenCalledTimes(reason === 'other' ? 1 : 0)
})

it('fragt das zuständige Fenster für Freigabe, Stopp und erzwungenen Stopp getrennt', async () => {
  const page = fakePage(1)
  const { scopeOf } = createConnectionScopes(vi.fn())
  const ask = vi.fn(async () => false)
  const text = messages().failures.stop
  expect(sessionDecision(page, scopeOf, () => true)).toBeUndefined()
  const decision = sessionDecision(page, scopeOf, () => true, ask)!
  for (const step of ['release', 'stop', 'force'] as const) expect(await decision.confirm(step)).toBe(false)
  expect(text.detached).toContain('Abgetrennte Prozesse')
  expect(ask.mock.calls).toEqual([
    [page, scopeOf, { message: text.unclear, detail: text.verify, action: text.resumeAction }],
    [page, scopeOf, { message: text.previous, detail: `${messages().dialogs.stop.canResume} ${text.detached}` }],
    [page, scopeOf, { message: text.unresponsive, detail: `${text.force} ${text.detached}`, action: text.forceAction }]
  ])
})

it('prüft vor jeder Rückfrage die zuständige Verbindung erneut', async () => {
  const page = fakePage(7)
  const scopes = createConnectionScopes(vi.fn())
  const current = vi.fn(() => true)
  const decision = sessionDecision(page, scopes.scopeOf, current, async () => true)!
  expect(decision.current()).toBe(true)
  expect(await decision.confirm('stop')).toBe(true)
  current.mockReturnValueOnce(false)
  expect(decision.current()).toBe(false)
  page.close()
  expect(decision.current()).toBe(false)
})
