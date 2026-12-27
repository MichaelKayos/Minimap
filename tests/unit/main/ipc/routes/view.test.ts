import { describe, expect, it, vi } from 'vitest'
import { view } from '@src/shared/contract/view'
import { routeView } from '@src/main/ipc/routes/view'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

describe('routeView', () => {
  it('gibt die Ansicht mit dem Absender weiter', () => {
    const changed = vi.fn()
    const route = routeHarness((router) => routeView(router, { changed, steered: vi.fn() }))
    const sender = fakePage(1)
    const report = { subject: { kind: 'page' as const, page: 'archive' }, included: false }
    route.send(view.changed, report, sender)
    expect(changed).toHaveBeenCalledWith(sender, report)
  })

  it('weist eine Ansicht mit Inhalt ab', () => {
    const changed = vi.fn()
    const route = routeHarness((router) => routeView(router, { changed, steered: vi.fn() }))
    route.send(
      view.changed,
      { subject: { kind: 'file', entry: 'a.ts', content: 'x' }, included: true } as never,
      fakePage(1)
    )
    expect(changed).not.toHaveBeenCalled()
  })

  it('gibt die Antwort auf eine Aktion des Steuerns mit dem Absender weiter (agenten-zugriff/10)', () => {
    const steered = vi.fn()
    const route = routeHarness((router) => routeView(router, { changed: vi.fn(), steered }))
    const sender = fakePage(1)
    route.send(view.steered, { requestId: 4, answer: 'suggested' }, sender)
    expect(steered).toHaveBeenCalledWith(sender, { requestId: 4, answer: 'suggested' })
  })
})
