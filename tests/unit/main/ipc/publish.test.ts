import { describe, expect, it, vi } from 'vitest'
import { app } from '../../../../src/shared/contract/app'
import { broadcast, providePages } from '../../../../src/main/ipc/publish'

const page = (destroyed = false) => ({ isDestroyed: () => destroyed, send: vi.fn() })

describe('broadcast', () => {
  it('schickt jeder offenen Seite das Ereignis genau einmal und überspringt zerstörte', () => {
    const one = page()
    const gone = page(true)
    const two = page()
    providePages(() => [one, gone, two])

    broadcast(app.sidebarWidthChanged, 300)

    expect(one.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 300)
    expect(two.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 300)
    expect(gone.send).not.toHaveBeenCalled()
  })

  it('fragt die Seiten bei jedem Aufruf neu', () => {
    const later = page()
    const pages = [] as ReturnType<typeof page>[]
    providePages(() => pages)

    broadcast(app.sidebarWidthChanged, 1)
    pages.push(later)
    broadcast(app.sidebarWidthChanged, 2)

    expect(later.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 2)
  })
})
