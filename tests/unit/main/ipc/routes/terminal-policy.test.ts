import { jsonProviderRules } from '@src/main/adapters/app-data/provider-profile'
import { expect, it, vi } from 'vitest'
import { createProviderPolicy } from '@src/main/providers'
import { aid, sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { world, ENVIRONMENT } from './terminal-route-harness'

const session = sid('job')
const owner = fakePage(7)
function policy(value: Record<string, unknown>) {
  return createProviderPolicy(jsonProviderRules({ readChecked: () => ({ ok: true, value }) }), 'posix', 'test')
}
it('prüft beim eigenen Anhängen Worktree und Modell, startet den Helfer aber im Hauptordner', async () => {
  const worktree = '/umgebung.worktrees/karte-12'
  const allowed = vi.fn(policy({ [worktree]: { trusted: true, models: ['sonnet'] } }).attach)
  const app = world(allowed)
  await app.start(owner, ENVIRONMENT, 'sonnet', worktree).finish(session, 'kurz')
  expect(await app.attach(session, owner)).toEqual({ ok: true, attached: true })
  expect(app.sessions.attachCwd).not.toHaveBeenCalled()
  expect(allowed).toHaveBeenLastCalledWith(ENVIRONMENT, worktree, 'sonnet', undefined)
  expect(app.ptys.last().request).toMatchObject({ cwd: ENVIRONMENT, args: ['attach', 'kurz'] })
  app.ptys.last().exit()
})
it('prüft bei einem gelisteten Job dessen Arbeitsordner, ohne ihn mit der PTY zu belegen', async () => {
  const jobCwd = '/umgebung.worktrees/karte-12/src'
  const allowed = vi.fn(policy({}).attach)
  const app = world(allowed)
  app.sessions.attachCwd.mockResolvedValue(jobCwd)
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
  expect(await app.attach(session, owner)).toEqual({ ok: true, attached: true })
  expect(allowed).toHaveBeenLastCalledWith(ENVIRONMENT, jobCwd, undefined, undefined)
  expect(app.ptys.last().request.cwd).toBe(ENVIRONMENT)
  app.ptys.last().exit()
})
it.each(['/umgebung/privat/a', undefined])(
  'sperrt einen fremden Job in %s bei eingeschränktem Unterordner',
  async (cwd) => {
    const app = world(policy({ '/umgebung/privat': { trusted: false } }).attach)
    app.sessions.attachCwd.mockResolvedValue(cwd)
    app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
    expect(await app.attach(session, owner)).toMatchObject({ ok: false, failure: { kind: 'invalid-input' } })
    expect(app.ptys.spawned).toHaveLength(0)
  }
)
it('gibt einem fremden Job kein erfundenes Modell', async () => {
  const app = world(policy({ [ENVIRONMENT]: { trusted: true, models: ['sonnet'] } }).attach)
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
  expect(await app.attach(session, owner)).toMatchObject({ ok: false, failure: { kind: 'invalid-input' } })
  expect(app.ptys.spawned).toHaveLength(0)
})
