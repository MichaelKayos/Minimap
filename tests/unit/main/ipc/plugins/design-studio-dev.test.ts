/** Die Route des Dev-Browsers (agent-driven-interactions/61): Antwort des Fensters und Einstieg des Nutzers. */
import { describe, expect, it, vi } from 'vitest'
import { routeStudioDev } from '@src/main/ipc/plugins/design-studio/studio-dev'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { AbsolutePath } from '@src/shared/brands'
import { studioDev } from '@src/shared/contract/studio-dev'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

const env = '/projekt' as AbsolutePath
const session = sid('aaaaaaaa-1111-4111-8111-111111111111')
const target = { prototypeId: 'pr-01m9fht620fjwa6c2v', source: { kind: 'file' as const, path: 'docs/a.html' } }

function setUp(environment: AbsolutePath | undefined) {
  const shown = vi.fn()
  const sessionTarget = vi.fn(async () => target)
  const adopt = vi.fn(async () => ({ reason: 'changed' as const }))
  const harness = routeHarness<Page>((router) => {
    const resultWay = () => ({ kind: 'file' as const, reason: 'not-studio-started' as const })
    routeStudioDev(
      router,
      () => ({ devViews: { shown }, devSources: { sessionTarget }, resultWay, checks: { adopt } }),
      {
        environmentOf: () => (environment ? ({ path: environment } as never) : null)
      }
    )
  })
  return { harness, shown, sessionTarget, adopt }
}

describe('Route studio-dev (agent-driven-interactions/61)', () => {
  it('das Ziel gilt nur in der Umgebung des Fensters und nennt, ob der Agent das Werkzeug hat', async () => {
    const page = fakePage(1)
    const open = setUp(env)
    expect(await open.harness.call(studioDev.target, { session }, page)).toEqual({
      ...target,
      via: { kind: 'file', reason: 'not-studio-started' }
    })
    expect(open.sessionTarget).toHaveBeenCalledWith(env, session)
    const none = setUp(undefined)
    expect(await none.harness.call(studioDev.target, { session }, page)).toEqual({ reason: 'no-environment' })
    expect(none.sessionTarget).not.toHaveBeenCalled()
  })

  it('gibt die Antwort des Fensters mit dem Absender weiter; eine fremde Ansicht-Kennung wird abgewiesen', async () => {
    const page = fakePage(2)
    const { harness, shown } = setUp(env)
    await harness.call(studioDev.shown, { view: 'dv-3', outcome: 'draft-open' }, page)
    expect(shown).toHaveBeenCalledWith(page, 'dv-3', 'draft-open')
    await expect(harness.call(studioDev.shown, { view: 'http://x', outcome: 'shown' }, page)).rejects.toThrow()
    expect(shown).toHaveBeenCalledOnce()
  })

  it('Übernehmen gilt dem Fenster des Absenders und liefert den Grund des Hauptprozesses (agent-driven-interactions/63)', async () => {
    const page = fakePage(1)
    const open = setUp(env)
    const input = { prototypeId: target.prototypeId, version: 2 }
    expect(await open.harness.call(studioDev.adopt, input, page)).toEqual({ reason: 'changed' })
    expect(open.adopt).toHaveBeenCalledWith(page, target.prototypeId, 2)
  })
})
