import { beforeEach, expect, it, vi } from 'vitest'

const shown = vi.fn()
const created = vi.fn()
const isSupported = vi.fn(() => true)
vi.mock('electron', () => ({
  Notification: Object.assign(
    function Notification(this: { show(): void }, options: unknown) {
      created(options)
      this.show = shown
    },
    { isSupported }
  )
}))

const { showSystemNotice } = await import('@src/main/adapters/electron/system-notice')

beforeEach(() => {
  shown.mockReset()
  created.mockReset()
  isSupported.mockReturnValue(true)
})

// Ein Hinweis des Systems mit fertigen Texten (erweiterungen/08): Die Inbox liefert sie aus ihrem Katalog, der
// Adapter kennt keine Erweiterung.
it('zeigt Titel und Text still an', () => {
  showSystemNotice({ title: 'Inbox', body: '2 neue Nachrichten' })
  expect(created).toHaveBeenCalledWith({ title: 'Inbox', body: '2 neue Nachrichten', silent: true })
  expect(shown).toHaveBeenCalledOnce()
})

it('ohne Hinweise des Systems oder bei einem Fehler: nichts, ohne Ausnahme', () => {
  isSupported.mockReturnValue(false)
  showSystemNotice({ title: 'Inbox', body: '1' })
  expect(created).not.toHaveBeenCalled()
  isSupported.mockImplementation(() => {
    throw new Error('gesperrt')
  })
  expect(() => showSystemNotice({ title: 'Inbox', body: '1' })).not.toThrow()
})
