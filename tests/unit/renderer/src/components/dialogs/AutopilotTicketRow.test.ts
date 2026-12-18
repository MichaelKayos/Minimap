import { describe, expect, it } from 'vitest'
import type { TicketLabel } from '@src/renderer/src/autopilot/autopilot-view'
import AutopilotTicketRow from '@src/renderer/src/components/dialogs/AutopilotTicketRow.vue'
import { mountWithApp } from '@tests/unit/mount'

const label = (fields: Partial<TicketLabel> = {}): TicketLabel => ({
  path: '.scratch/alpha/issues/02-zwei.md',
  feature: 'alpha',
  number: '02',
  title: 'Ein langer Titel',
  bug: false,
  ...fields
})

function mountRow(props: { label: TicketLabel; stacked?: boolean }, slots: Record<string, string> = {}) {
  return mountWithApp(AutopilotTicketRow, { props, slots }).wrapper
}

describe('Zeile im Reiter „Tickets“', () => {
  it('Feature und Nummer, der Titel auch als Tooltip zum Kürzen', () => {
    const wrapper = mountRow({ label: label() })
    expect(wrapper.get('.ticket-id').text()).toBe('alpha #02')
    expect(wrapper.get('.ticket-title').text()).toBe('Ein langer Titel')
    expect(wrapper.get('.ticket-title').attributes('title')).toBe('Ein langer Titel')
    expect(wrapper.find('.chip').exists()).toBe(false)
  })

  it('„Bug“ bei einem Bug', () => {
    expect(
      mountRow({ label: label({ bug: true }) })
        .get('.chip')
        .text()
    ).toBe('Bug')
  })

  it('rechts der Inhalt des Slots, darunter der Slot „after“', () => {
    const wrapper = mountRow(
      { label: label() },
      { default: '<span class="angabe">läuft</span>', after: '<pre class="unten">Ausgabe</pre>' }
    )
    expect(wrapper.get('.right .angabe').text()).toBe('läuft')
    expect(wrapper.get('li > .unten').text()).toBe('Ausgabe')
  })

  it('zweizeilig nur mit `stacked`', () => {
    expect(mountRow({ label: label() }).get('.row').classes()).not.toContain('stacked')
    expect(mountRow({ label: label(), stacked: true }).get('.row').classes()).toContain('stacked')
  })
})
