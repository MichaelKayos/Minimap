/** Der Behälter der Beiträge mit dem Tray im Zusammenbau (erweiterungen/05): Schalten zeichnet den Tray neu (07). */
import { describe, expect, it, vi } from 'vitest'
import { composeContributions } from '@src/main/app/contribution-parts'
import { absolutePath } from '@src/shared/brands'
import { fakeAppTray } from '@tests/fakes/app-tray'

function setup(closed = vi.fn()) {
  const fake = fakeAppTray({ available: true })
  const windows = { bringAppToFront: vi.fn(), registry: { environmentPages: () => [], focusPage: vi.fn() } }
  const parts = {
    windows: () => windows,
    autopilot: () => ({ stateOf: () => ({ on: false }) }),
    quitting: () => ({ isQuitting: () => false, request: vi.fn() }),
    folders: () => ({ closed })
  }
  const composed = composeContributions({ error: vi.fn() }, fake.port, parts as never, vi.fn())
  composed.tray.start()
  return { fake, ...composed }
}

describe('Tray nach dem Schalten einer Erweiterung (erweiterungen/07)', () => {
  it('eingeschaltet erscheint ihr Abschnitt, abgeschaltet verschwindet er, ohne weiteren Anlass', () => {
    const { fake, contributions } = setup()
    expect(fake.last()?.sections).toEqual([])

    const added = contributions.add('probe', { tray: () => ({ status: 'Probe · 1' }) })
    expect(fake.last()?.sections).toEqual([{ status: 'Probe · 1' }])

    added.dispose()
    expect(fake.last()?.sections).toEqual([])
  })
})

describe('Ein Ordner ohne Fenster (`minimap serve`, workflow-board/77)', () => {
  it('was ein Fenster braucht, beginnt erst mit ihm und endet mit ihm; der Rest läuft mit der Umgebung', () => {
    const { contributions, windowOpened } = setup()
    const seen: string[] = []
    const held = (name: string) => () => {
      seen.push(`${name} beginnt`)
      return { dispose: () => void seen.push(`${name} endet`) }
    }
    contributions.add('probe', { environmentOpened: held('Beobachten'), windowOpened: held('Antworten') })
    const root = absolutePath('/projekt')
    const environment = contributions.environmentOpened(root)
    expect(seen).toEqual(['Beobachten beginnt'])
    windowOpened(root).dispose()
    environment.dispose()
    expect(seen.slice(1)).toEqual(['Antworten beginnt', 'Antworten endet', 'Beobachten endet'])
  })
})

describe('Ein Ordner schließt (erweiterungen/12)', () => {
  it('der Erweiterungs-Host erfährt es erst beim Schließen, mit dem Ordner', () => {
    const closed = vi.fn()
    const { windowOpened, environmentClosed } = setup(closed)
    const opened = windowOpened(absolutePath('/projekt'))
    expect(closed).not.toHaveBeenCalled()
    opened.dispose()
    expect(closed).not.toHaveBeenCalled()
    environmentClosed(absolutePath('/projekt'))
    expect(closed).toHaveBeenCalledWith('/projekt')
  })
})
