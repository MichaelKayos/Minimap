import { describe, expect, it, vi } from 'vitest'
import { app } from '../../../../src/shared/contract/app'
import { broadcaster, publish } from '../../../../src/main/page/publish'

const page = (destroyed = false) => ({ isDestroyed: () => destroyed, send: vi.fn() })

describe('broadcast', () => {
  it('schickt jeder offenen Seite das Ereignis genau einmal und überspringt zerstörte', () => {
    const one = page()
    const gone = page(true)
    const two = page()
    const broadcast = broadcaster(() => [one, gone, two])

    broadcast(app.sidebarWidthChanged, 300)

    expect(one.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 300)
    expect(two.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 300)
    expect(gone.send).not.toHaveBeenCalled()
  })

  it('fragt die Seiten bei jedem Aufruf neu', () => {
    const later = page()
    const pages = [] as ReturnType<typeof page>[]
    const broadcast = broadcaster(() => pages)

    broadcast(app.sidebarWidthChanged, 1)
    pages.push(later)
    broadcast(app.sidebarWidthChanged, 2)

    expect(later.send).toHaveBeenCalledExactlyOnceWith(app.sidebarWidthChanged.channel, 2)
  })
})

describe('publish im Entwicklungs-Build (technik/125)', () => {
  it('meldet einen Wert, der nicht zum Vertrag passt, in der Konsole und schickt ihn trotzdem', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const target = page()

    publish(target, app.sidebarWidthChanged, '300' as unknown as number)
    publish(target, app.sidebarWidthChanged, 300)

    expect(target.send).toHaveBeenCalledTimes(2)
    expect(error).toHaveBeenCalledTimes(1)
    expect(String(error.mock.calls[0]?.[0])).toContain('Ereignis app.sidebar-width-changed passt nicht zum Vertrag')
    error.mockRestore()
  })
})

describe('publish und zerstörte Seiten (technik/165)', () => {
  it('schickt einer zerstörten Seite nichts, auch wenn der Aufrufer nicht prüft', () => {
    const gone = page(true)
    publish(gone, app.sidebarWidthChanged, 300)
    expect(gone.send).not.toHaveBeenCalled()
  })

  it('prüft erst beim Senden: Eine Seite, die nach dem Warten zerstört ist, bekommt nichts', async () => {
    let destroyed = false
    const target = { isDestroyed: () => destroyed, send: vi.fn() }
    await Promise.resolve()
    destroyed = true
    publish(target, app.sidebarWidthChanged, 300)
    expect(target.send).not.toHaveBeenCalled()
  })
})
