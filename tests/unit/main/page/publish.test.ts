import { describe, expect, it, vi } from 'vitest'
import { app } from '@src/shared/contract/app'
import { broadcaster, publish } from '@src/main/page/publish'

const page = (destroyed = false) => ({ isDestroyed: () => destroyed, send: vi.fn() })

describe('broadcast', () => {
  it('schickt jeder offenen Seite das Ereignis genau einmal und überspringt zerstörte', () => {
    const one = page()
    const gone = page(true)
    const two = page()
    const broadcast = broadcaster(() => [one, gone, two])

    broadcast(app.languageChanged, 'de')

    expect(one.send).toHaveBeenCalledExactlyOnceWith(app.languageChanged.channel, 'de')
    expect(two.send).toHaveBeenCalledExactlyOnceWith(app.languageChanged.channel, 'de')
    expect(gone.send).not.toHaveBeenCalled()
  })

  it('fragt die Seiten bei jedem Aufruf neu', () => {
    const later = page()
    const pages = [] as ReturnType<typeof page>[]
    const broadcast = broadcaster(() => pages)

    broadcast(app.languageChanged, 'de')
    pages.push(later)
    broadcast(app.languageChanged, 'en')

    expect(later.send).toHaveBeenCalledExactlyOnceWith(app.languageChanged.channel, 'en')
  })
})

describe('publish in Vitest (testing/29)', () => {
  it('wirft bei einem Wert, der nicht zum Vertrag passt, und schickt ihn nicht', () => {
    const target = page()

    expect(() => publish(target, app.languageChanged, 'fr' as unknown as 'de')).toThrow(
      'Ereignis app.language-changed passt nicht zum Vertrag'
    )
    publish(target, app.languageChanged, 'de')

    expect(target.send).toHaveBeenCalledExactlyOnceWith(app.languageChanged.channel, 'de')
  })
})

describe('publish und zerstörte Seiten (reliability/10)', () => {
  it('schickt einer zerstörten Seite nichts, auch wenn der Aufrufer nicht prüft', () => {
    const gone = page(true)
    publish(gone, app.languageChanged, 'de')
    expect(gone.send).not.toHaveBeenCalled()
  })

  it('prüft erst beim Senden: Eine Seite, die nach dem Warten zerstört ist, bekommt nichts', async () => {
    let destroyed = false
    const target = { isDestroyed: () => destroyed, send: vi.fn() }
    await Promise.resolve()
    destroyed = true
    publish(target, app.languageChanged, 'de')
    expect(target.send).not.toHaveBeenCalled()
  })
})
