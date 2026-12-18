/** Der Tray der App im Zusammenbau (ADR 0025, app-rahmen/78), mit dem Ersatz des Ports. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { autopilotWord, createAppTray } from '@src/main/app/tray-parts'
import type { AppTraySection } from '@src/main/ports/app-tray'
import { fakeAppTray } from '@tests/fakes/app-tray'

const folder = (id: number, name: string) => ({
  environment: { path: absolutePath(`/a/${name}`), name },
  page: { pageId: id }
})

const paused = { reason: 'start-failures' as const, at: 1 }

function setup(available = true) {
  const fake = fakeAppTray({ available })
  const pages = [folder(3, 'nordlicht'), folder(5, 'website')]
  const states = new Map<string, { on: boolean; paused?: { reason: 'start-failures'; at: number } }>([
    ['/a/nordlicht', { on: true }]
  ])
  const windows = {
    bringAppToFront: vi.fn(),
    registry: { environmentPages: () => pages, focusPage: vi.fn() }
  }
  const quitting = { isQuitting: vi.fn(() => false), request: vi.fn() }
  const sections: AppTraySection[] = []
  const tray = createAppTray(fake.port, {
    windows: () => windows,
    autopilot: () => ({ stateOf: (path: string) => states.get(path) ?? { on: false } }),
    quitting: () => quitting,
    sections: () => sections
  })
  return { fake, tray, pages, states, windows, quitting, sections }
}

describe('Tray der App', () => {
  it('meldet je offenem Ordner einen Eintrag und den Autopilot als Wort', () => {
    const { fake, tray, pages, states } = setup()
    expect(tray.available()).toBe(false)
    const started = tray.start()
    expect(tray.available()).toBe(true)
    expect(fake.last()).toEqual({
      folders: [
        { page: 3, name: 'nordlicht' },
        { page: 5, name: 'website' }
      ],
      autopilot: 'on',
      sections: []
    })
    pages.pop()
    states.set('/a/nordlicht', { on: true, paused })
    tray.refresh()
    expect(fake.last()).toEqual({ folders: [{ page: 3, name: 'nordlicht' }], autopilot: 'paused', sections: [] })
    started.dispose()
    expect(fake.disposed).toBe(1)
    expect(tray.available()).toBe(false)
    tray.refresh()
    expect(fake.states).toHaveLength(2)
  })

  it('Linksklick zeigt das letzte Fenster, „Zeigen“ das Fenster des Ordners, „Beenden“ geht den einen Weg', () => {
    const { fake, tray, windows, quitting } = setup()
    tray.start()
    fake.actions?.showLast()
    expect(windows.bringAppToFront).toHaveBeenCalledOnce()
    fake.actions?.show(5)
    expect(windows.registry.focusPage).toHaveBeenCalledWith(5)
    fake.actions?.quit()
    expect(quitting.request).toHaveBeenCalledOnce()
    // Während des Beendens öffnet der Tray kein Fenster mehr.
    quitting.isQuitting.mockReturnValue(true)
    fake.actions?.showLast()
    fake.actions?.show(3)
    expect(windows.bringAppToFront).toHaveBeenCalledOnce()
    expect(windows.registry.focusPage).toHaveBeenCalledOnce()
  })

  it('nimmt die Abschnitte der Erweiterungen bei jeder Meldung neu auf (erweiterungen/05)', () => {
    const { fake, tray, sections } = setup()
    tray.start()
    expect(fake.last()?.sections).toEqual([])
    const section = { status: 'Inbox · 1 aktiv' }
    sections.push(section)
    tray.refresh()
    expect(fake.last()?.sections).toEqual([section])
    sections.pop()
    tray.refresh()
    expect(fake.last()?.sections).toEqual([])
  })

  it('bleibt ohne Statusbereich nicht verfügbar', () => {
    const { fake, tray } = setup(false)
    tray.start()
    expect(fake.created).toBe(1)
    expect(tray.available()).toBe(false)
    tray.refresh()
    expect(fake.states).toEqual([])
    const parts = { windows: vi.fn(), autopilot: vi.fn(), quitting: vi.fn(), sections: vi.fn() }
    expect(createAppTray(undefined, parts).start()).toBeDefined()
  })

  it('wartet auf ein Symbol, das erst nach der Prüfung des Statusbereichs kommt (app-rahmen/81)', async () => {
    const fake = fakeAppTray()
    const arrived = vi.fn()
    let arrive: (present: boolean) => void = () => undefined
    const present = new Promise<boolean>((resolve) => (arrive = resolve))
    const tray = createAppTray(async (actions) => ((await present) ? fake.port(actions) : undefined), {
      windows: () => ({
        bringAppToFront: vi.fn(),
        registry: { environmentPages: () => [folder(3, 'nordlicht')], focusPage: vi.fn() }
      }),
      autopilot: () => ({ stateOf: () => ({ on: false }) }),
      quitting: () => ({ isQuitting: () => false, request: vi.fn() }),
      sections: () => [],
      arrived
    })
    tray.start()
    // Bis zur Antwort gilt der Tray als fehlend: Schließen schließt wie bisher.
    expect(tray.available()).toBe(false)
    expect(arrived).not.toHaveBeenCalled()
    arrive(true)
    await vi.waitFor(() => expect(tray.available()).toBe(true))
    expect(fake.last()).toEqual({ folders: [{ page: 3, name: 'nordlicht' }], autopilot: 'off', sections: [] })
    // Wer vorher fragte (Inbox im Hintergrund, Einstellungen), erfährt es (app-rahmen/81).
    expect(arrived).toHaveBeenCalledOnce()
  })

  it('räumt ein Symbol ab, das erst nach dem Abbau kommt', async () => {
    const fake = fakeAppTray()
    let arrive: (present: boolean) => void = () => undefined
    const present = new Promise<boolean>((resolve) => (arrive = resolve))
    const arrived = vi.fn()
    const tray = createAppTray(async (actions) => ((await present) ? fake.port(actions) : undefined), {
      windows: vi.fn(),
      autopilot: vi.fn(),
      quitting: vi.fn(),
      sections: vi.fn(),
      arrived
    })
    tray.start().dispose()
    arrive(true)
    await vi.waitFor(() => expect(fake.disposed).toBe(1))
    expect(arrived).not.toHaveBeenCalled()
    expect(tray.available()).toBe(false)
    expect(fake.states).toEqual([])
  })
})

describe('autopilotWord', () => {
  it('angehalten vor an vor aus; ein angehaltener, ausgeschalteter Autopilot zählt als aus', () => {
    expect(autopilotWord([])).toBe('off')
    expect(autopilotWord([{ on: false, paused }, undefined])).toBe('off')
    expect(autopilotWord([{ on: false }, { on: true }])).toBe('on')
    expect(autopilotWord([{ on: true }, { on: true, paused }])).toBe('paused')
  })
})
