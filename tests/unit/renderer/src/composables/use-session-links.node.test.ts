import type { IBuffer, IBufferRange } from '@xterm/xterm'
import { describe, expect, it, vi } from 'vitest'
import { useSessionLinks } from '@src/renderer/src/composables/use-session-links'
import { fakeApi } from '../../../api-module'

function setup(fullscreen = true, internal: { open: (uri: string) => void } | undefined = undefined) {
  const services = {
    existing: vi.fn(async (entries: unknown[]) => entries as never),
    open: vi.fn(),
    answered: vi.fn(),
    internal: () => internal
  }
  const links = useSessionLinks(
    {
      buffer: () => ({ getLine: () => undefined }) as unknown as IBuffer,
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
    expect(terminal.registerLinkProvider).toHaveBeenCalledTimes(2)
    expect(terminal.registerLinkProvider).toHaveBeenCalledWith(
      expect.objectContaining({ provideLinks: expect.any(Function) })
    )
    links.dispose()
    expect(registration.dispose).toHaveBeenCalledTimes(2)
  })

  it('nach der Rückfrage darf das Terminal die Tastatur wieder nehmen', () => {
    const { links, services } = setup()
    links.answerLink(false)
    expect(services.answered).toHaveBeenCalledOnce()
  })

  it('ein Verweis in die App (OSC 8) geht an die Erweiterung, nie in Browser oder Datei (agent-driven-interactions/34)', () => {
    const internal = { open: vi.fn() }
    const { links, services } = setup(true, internal)
    links.linkHandler.activate(click, 'minimap://interaction/a', range)
    links.linkHandler.activate(click, 'minimap://interaction/b', range)
    expect(internal.open.mock.calls).toEqual([['minimap://interaction/a'], ['minimap://interaction/b']])
    expect(fakeApi().app.openExternal).not.toHaveBeenCalled()
    expect(services.existing).not.toHaveBeenCalled()
    expect(services.open).not.toHaveBeenCalled()
  })

  it('ohne Erweiterung tut ein Verweis in die App nichts', () => {
    const { links, services } = setup(true, undefined)
    links.linkHandler.activate(click, 'minimap://interaction/a', range)
    links.linkHandler.hover({ clientX: 1, clientY: 2 } as MouseEvent, 'minimap://interaction/a')
    expect(links.linkTip.value).toBeUndefined()
    expect(links.linkQuestion.value).toBeUndefined()
    expect(fakeApi().app.openExternal).not.toHaveBeenCalled()
    expect(services.existing).not.toHaveBeenCalled()
  })
})
