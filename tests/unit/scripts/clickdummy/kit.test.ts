// Das Kit der Clickdummy-Werkbank (user-interface/14): `mountClickdummy` zeichnet echte Komponenten der App mit dem
// falschen Transport aus tests/web/ und den eigenen Daten eines Clickdummys. Eigenes Vitest-Projekt `clickdummy`:
// ohne die Fake-API des Projekts `dom`, damit die Komponenten wie im Browser `window.minimap` lesen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { App } from 'vue'
import { messagesFor } from '@src/shared/i18n'
import type { ClickdummyOptions } from '@clickdummy/kit'
import { beispielDaten, beispielOrte, langerName } from '@clickdummy/beispiel/daten'

/**
 * Das Kit frisch geladen, mit frischer Oberfläche: `app/api.ts` hält `window.minimap` vom ersten Laden fest, wie im
 * Browser, wo jeder Clickdummy eine eigene Seite ist.
 */
const mountClickdummy = async (options: ClickdummyOptions) => (await import('@clickdummy/kit')).mountClickdummy(options)
const text = (): string => document.querySelector('#app')?.textContent ?? ''
const mounted: App[] = []
/** Der erste Test lädt die ganze App kalt; auf ausgelasteten CI-Läufern (macOS) dauert das mehr als 5 s. */
const COLD_START = 15_000

beforeEach(() => {
  vi.resetModules()
  document.body.innerHTML = '<div id="app"></div>'
  history.replaceState(null, '', '/')
  localStorage.clear()
})
afterEach(() => {
  mounted.splice(0).forEach((app) => app.unmount())
})

describe('mountClickdummy', () => {
  it(
    'zeichnet im Beispiel die echte Startseite mit seinen eigenen Orten statt der Beispieldaten',
    async () => {
      await import('@clickdummy/beispiel/main')

      await vi.waitFor(
        () => {
          for (const { name } of beispielOrte) expect(text()).toContain(name)
        },
        { timeout: COLD_START }
      )
      expect(text()).toContain(messagesFor('de').start.recent)
      // Die Orte aus tests/web/sample-data.ts sind ersetzt.
      expect(text()).not.toContain('Werkstatt')
    },
    2 * COLD_START
  )

  it('ergänzt die Beispieldaten nur: Was `data` nicht beantwortet, kommt aus tests/web/', async () => {
    const { app } = await mountClickdummy({
      root: () => import('@clickdummy/beispiel/BeispielSeite.vue'),
      data: beispielDaten
    })
    mounted.push(app)

    expect(await window.minimap.environments.recent()).toEqual(beispielOrte)
    expect(await window.minimap.app.environment()).toEqual(expect.objectContaining({ name: 'Nordlicht' }))
  })

  it('setzt window.minimap, bevor die Wurzel lädt: app/api.ts liest es beim Laden', async () => {
    let seen: unknown
    const { app } = await mountClickdummy({
      root: async () => {
        seen = window.minimap
        return import('@clickdummy/beispiel/BeispielSeite.vue')
      }
    })
    mounted.push(app)

    expect(seen).toEqual(expect.objectContaining({ language: 'de' }))
  })

  it('zeichnet mit dem englischen Katalog, wenn der Clickdummy es verlangt', async () => {
    const { app } = await mountClickdummy({
      root: () => import('@clickdummy/beispiel/BeispielSeite.vue'),
      data: beispielDaten,
      language: 'en'
    })
    mounted.push(app)

    await vi.waitFor(() => expect(text()).toContain(messagesFor('en').start.recent))
    expect(window.minimap.language).toBe('en')
  })
})

/** Öffnet das Beispiel unter dieser Adresse, wie `npm run clickdummy -- beispiel` im Browser. */
async function openBeispiel(hash: string): Promise<void> {
  history.replaceState(null, '', `/${hash}`)
  await import('@clickdummy/beispiel/main')
}
const panel = (): HTMLElement | null => document.querySelector('#clickdummy-prototype')
const panelText = (): string => panel()?.textContent ?? ''

describe('Panel „Prototyp“', () => {
  it('liegt außerhalb der App-Fläche und öffnet sich über den ruhigen Knopf „Prototyp“', async () => {
    await openBeispiel('')
    const toggle = await vi.waitFor(() => {
      const button = document.querySelector<HTMLButtonElement>('#clickdummy-panel .clickdummy-toggle')
      expect(button?.textContent?.trim()).toBe('Prototyp')
      return button
    })
    expect(document.querySelector('#app')?.contains(toggle)).toBe(false)

    toggle?.click()

    await vi.waitFor(() => expect(panel()).not.toBeNull())
    expect(location.hash).toBe('#start&panel')
  })

  it('zeigt mit `&panel` im Hash den Zustand und das offene Panel mit Zuständen, Randfällen und Lastdaten', async () => {
    await openBeispiel('#hinweis&panel')

    await vi.waitFor(() => expect(text()).toContain('Entwurf: Neu in dieser Version'))
    expect(panelText()).toContain('Mit Hinweis (Entwurf)')
    expect(panelText()).toContain('Sehr lange Namen')
    expect(panelText()).toContain('Lastdaten (#last)')
  })

  it('wechselt den Zustand aus dem Clickdummy heraus und schreibt den Hash', async () => {
    await openBeispiel('#hinweis')
    const hide = await vi.waitFor(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('#app button')].find(
        (candidate) => candidate.textContent?.trim() === 'Ausblenden'
      )
      expect(button).toBeDefined()
      return button
    })

    hide?.click()

    await vi.waitFor(() => expect(text()).not.toContain('Entwurf: Neu in dieser Version'))
    expect(location.hash).toBe('#start')
  })

  it('protokolliert einen Schreibzugriff mit Kanal und Nutzlast', async () => {
    await openBeispiel('#start&panel')
    await vi.waitFor(() => expect(panel()).not.toBeNull())

    await window.minimap.environments.forget('/beispiel/hafenkante')

    await vi.waitFor(() => expect(panelText()).toContain('environments.forget'))
    expect(panelText()).toContain('/beispiel/hafenkante')
    expect(panelText()).not.toContain('Noch nichts.')
  })

  it('nimmt System und Sprache aus dem Hash und bietet beide im Panel an', async () => {
    await openBeispiel('#start&host=win32&lang=en&panel')

    await vi.waitFor(() => expect(text()).toContain(messagesFor('en').start.recent))
    expect(window.minimap.host.id).toBe('win32')
    expect(window.minimap.language).toBe('en')
    for (const label of ['macOS', 'Windows', 'Linux', 'Deutsch', 'English']) expect(panelText()).toContain(label)
  })

  it('zeigt den Hinweis des Clickdummys zum Durchklicken im Panel', async () => {
    history.replaceState(null, '', '/#panel')
    const { app } = await mountClickdummy({
      root: () => import('@clickdummy/beispiel/BeispielSeite.vue'),
      hint: 'Ins Raster klicken und ? drücken.'
    })
    mounted.push(app)

    await vi.waitFor(() => expect(panelText()).toContain('Ins Raster klicken und ? drücken.'))
  })

  it('nimmt mit `#last` die Lastdaten, mit einem Randfall dessen Daten', async () => {
    await openBeispiel('#last')
    await vi.waitFor(() => expect(text()).toContain('Ort 60'))

    vi.resetModules()
    document.body.innerHTML = '<div id="app"></div>'
    await openBeispiel('#lange-namen')
    await vi.waitFor(() => expect(text()).toContain(langerName))
  })
})
