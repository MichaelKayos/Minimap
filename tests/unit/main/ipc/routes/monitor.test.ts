import { describe, expect, it, vi } from 'vitest'
import { routeMonitor } from '@src/main/ipc/routes/monitor'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { monitor } from '@src/shared/contract/monitor'
import { routeHarness } from '@tests/support/route-harness'
import { tid } from '@tests/fakes/terminal-id'
import { fakePage } from '@tests/fakes/connection'

const window = fakePage(1)

function harness() {
  const systemMonitor = { watch: vi.fn(), unwatch: vi.fn(), show: vi.fn(() => true) }
  const route = routeHarness<Page>((router) => routeMonitor(router, systemMonitor))
  return { systemMonitor, route }
}

describe('Vertrag des Systemmonitors für das Fenster', () => {
  it('„watch“ beginnt das Abo des Fensters, das fragt', async () => {
    const { systemMonitor, route } = harness()
    await route.call(monitor.watch, undefined, window)
    expect(systemMonitor.watch).toHaveBeenCalledWith(window)
  })

  it('„unwatch“ beendet es', () => {
    const { systemMonitor, route } = harness()
    route.send(monitor.unwatch, undefined, window)
    expect(systemMonitor.unwatch).toHaveBeenCalledWith(window)
  })

  it('„show“ zeigt das Terminal und sagt, ob es noch offen war (systemmonitor/02)', async () => {
    const { systemMonitor, route } = harness()
    expect(await route.call(monitor.show, { terminalId: tid(3) }, window)).toBe(true)
    expect(systemMonitor.show).toHaveBeenCalledWith(tid(3))
  })
})
