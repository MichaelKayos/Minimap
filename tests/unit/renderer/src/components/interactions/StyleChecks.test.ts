// Ticket 48: Die Probe der Stilauswahl in festen Breiten und Zuständen. Jede Kombination aus schmal/breit und
// mit Daten/leer/lädt/Fehler/langer Text rendert dieselbe Probe mit ihrem Zustand als Wort und der festen Breite;
// „Prüfen“ nennt Kontrast, Überlauf, Umfang und Grenzen. Layout misst happy-dom nicht: Die Breiten sind hier nur
// gesetzt; dass eine Probe in ihrer Breite nicht überläuft, misst die Komponente erst in der echten App.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StyleCheckReport from '@src/renderer/src/components/interactions/StyleCheckReport.vue'
import StyleStage from '@src/renderer/src/components/interactions/StyleStage.vue'
import {
  STYLE_STATES,
  STYLE_WIDTH_NAMES,
  STYLE_WIDTHS,
  styleCheckOf
} from '@src/renderer/src/interactions/style-checks'
import { de } from '@src/shared/i18n/de'
import { mountWithApp } from '@tests/unit/mount'

const look = { layout: 'editorial', palette: 'paper', typeface: 'serif', density: 'airy' } as const
const words = de.interactions.styleChecks

function mountStage() {
  return mountWithApp(StyleStage, { props: { look, label: 'Journal', chosen: true } })
}

const combinations = STYLE_WIDTH_NAMES.flatMap((width) => STYLE_STATES.map((state) => [width, state] as const))

describe('Stilauswahl: Zustände und Breiten', () => {
  it.each(combinations)('zeigt die Probe %s im Zustand %s', async (width, state) => {
    const { wrapper } = mountStage()
    await wrapper.get(`[data-test="style-width-${width}"]`).trigger('click')
    await wrapper.get('[data-test="style-state-choice"]').setValue(state)
    await flushPromises()
    const viewport = wrapper.get('[data-test="style-current"] .viewport')
    expect(viewport.attributes('style')).toContain(`width: ${STYLE_WIDTHS[width]}px`)
    expect(wrapper.get(`[data-test="style-width-${width}"]`).attributes('aria-pressed')).toBe('true')
    const specimen = wrapper.get('[data-test="style-current"] [data-test="style-specimen"]')
    expect(specimen.attributes('data-state')).toBe(state)
    const text = specimen.text()
    // Kopf und Marke stehen in jedem Zustand, der Zustand selbst als Wort.
    expect(text).toContain('Atlas')
    if (state === 'empty' || state === 'loading' || state === 'error') {
      expect(specimen.get('[data-test="style-state"]').text()).toBe(words.sample[state])
      expect(text).not.toContain('18')
    } else if (state === 'long') {
      expect(text).toContain(words.sample.longTitle)
      expect(text).toContain(words.sample.longRow)
    } else {
      expect(text).toContain('18')
      expect(text).toContain('Rückmeldungen')
    }
  })

  it('prüft Kontrast und Überlauf und nennt Umfang und Grenzen', async () => {
    const { wrapper } = mountStage()
    await wrapper.get('[data-test="style-width-narrow"]').trigger('click')
    await wrapper.get('[data-test="style-state-choice"]').setValue('long')
    await wrapper.get('[data-test="style-check-run"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="style-contrast-text"]').text()).toMatch(/^Kontrast · Text auf Grund\s*\d+,\d\d : 1/)
    expect(wrapper.get('[data-test="style-contrast-text"]').text()).toContain('mindestens 4,5')
    expect(wrapper.find('[data-test="style-contrast-accent"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="style-overflow"]').text()).toMatch(/px · \d+ Elemente/)
    // happy-dom misst keine Breiten: Das Ergebnis sagt das, statt „Kein Überlauf“ zu melden.
    expect(wrapper.get('[data-test="style-overflow"]').text()).toContain('Nicht gemessen')
    expect(wrapper.get('[data-test="style-check-scope"]').text()).toBe(
      'Umfang2 Farbpaare · aktuelle Probe · Langer Text · Schmal'
    )
    expect(wrapper.get('[data-test="style-check-limits"]').text()).toContain(words.limitsValue)
    expect(wrapper.get('[data-test="style-check-run"]').text()).toBe('Geprüft')
  })

  it('verwirft das Ergebnis, sobald Zustand oder Breite wechseln', async () => {
    const { wrapper } = mountStage()
    await wrapper.get('[data-test="style-check-run"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="style-check"]').exists()).toBe(true)
    await wrapper.get('[data-test="style-width-narrow"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="style-check"]').exists()).toBe(false)
  })
})

describe('Stilauswahl: Bericht der Prüfung', () => {
  // Gemessene Maße von Hand, denn happy-dom misst keine Breiten.
  const report = (measures: { scrollWidth: number; clientWidth: number }[]) =>
    mountWithApp(StyleCheckReport, {
      props: { check: styleCheckOf(look, { state: 'long', width: 'narrow' }, measures) }
    })
      .wrapper.get('[data-test="style-overflow"]')
      .text()

  it('meldet „Kein Überlauf“ nur mit gemessenen Elementen, sonst Anzahl und Breite', () => {
    expect(
      report([
        { scrollWidth: 320, clientWidth: 320 },
        { scrollWidth: 100, clientWidth: 100 }
      ])
    ).toContain(words.noOverflow)
    const wide = report([
      { scrollWidth: 320, clientWidth: 320 },
      { scrollWidth: 400, clientWidth: 200 }
    ])
    expect(wide).toContain(words.overflowing(1))
    expect(wide).toContain(words.measured(320, 2))
  })
})
