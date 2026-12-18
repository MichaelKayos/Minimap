import type { IBuffer, IBufferRange } from '@xterm/xterm'
import { describe, expect, it, vi } from 'vitest'
import { useSessionLinks } from '@src/renderer/src/composables/use-session-links'

function setup(fullscreen = true) {
  const services = {
    existing: vi.fn(async (entries: unknown[]) => entries as never),
    open: vi.fn(),
    answered: vi.fn()
  }
  const links = useSessionLinks(
    {
      buffer: () => ({}) as IBuffer,
      fullscreen: () => fullscreen,
      root: () => '/projekt',
      cwd: () => undefined,
      platform: 'posix'
    },
    services
  )
  return { links, services }
}

const range = {} as IBufferRange
const click = {} as MouseEvent

describe('useSessionLinks: Links im Terminal einer Session (infrastructure/27)', () => {
  it('ein Dateilink des Programms öffnet die Datei im Vollbild', async () => {
    const { links, services } = setup()
    links.linkHandler.activate(click, 'file:///projekt/Plan.md', range)
    await vi.waitFor(() => expect(services.open).toHaveBeenCalledOnce())
    expect(links.linkHandler.allowNonHttpProtocols).toBe(true)
  })

  it('in der Kachel gelten keine Dateilinks', async () => {
    const { links, services } = setup(false)
    links.linkHandler.activate(click, 'file:///projekt/Plan.md', range)
    await Promise.resolve()
    expect(services.existing).not.toHaveBeenCalled()
    expect(services.open).not.toHaveBeenCalled()
  })

  it('meldet die Dateipfade beim Terminal an und beim Abbau ab', () => {
    const { links } = setup()
    const registration = { dispose: vi.fn() }
    const terminal = { registerLinkProvider: vi.fn(() => registration) }
    links.register(terminal)
    expect(terminal.registerLinkProvider).toHaveBeenCalledWith(
      expect.objectContaining({ provideLinks: expect.any(Function) })
    )
    links.dispose()
    expect(registration.dispose).toHaveBeenCalledOnce()
  })

  it('nach der Rückfrage darf das Terminal die Tastatur wieder nehmen', () => {
    const { links, services } = setup()
    links.answerLink(false)
    expect(services.answered).toHaveBeenCalledOnce()
  })
})
