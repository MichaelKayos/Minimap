import { describe, expect, it, vi } from 'vitest'
import { view } from '@src/shared/contract/view'
import { routeView } from '@src/main/ipc/routes/view'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

describe('routeView', () => {
  it('gibt die Ansicht mit dem Absender weiter', () => {
    const changed = vi.fn()
    const route = routeHarness((router) => routeView(router, { changed }))
    const sender = fakePage(1)
    const report = { subject: { kind: 'page' as const, page: 'archive' }, included: false }
    route.send(view.changed, report, sender)
    expect(changed).toHaveBeenCalledWith(sender, report)
  })

  it('weist eine Ansicht mit Inhalt ab', () => {
    const changed = vi.fn()
    const route = routeHarness((router) => routeView(router, { changed }))
    route.send(
      view.changed,
      { subject: { kind: 'file', entry: 'a.ts', content: 'x' }, included: true } as never,
      fakePage(1)
    )
    expect(changed).not.toHaveBeenCalled()
  })
})
