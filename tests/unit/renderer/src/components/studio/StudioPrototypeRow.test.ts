import { afterEach, describe, expect, it } from 'vitest'
import StudioPrototypeRow from '@src/renderer/src/components/studio/StudioPrototypeRow.vue'
import type { StudioRow } from '@src/renderer/src/studio/studio-rows'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const row = (fields: Partial<StudioRow> = {}): StudioRow => ({
  id: 'pr-1',
  name: 'Kundenliste',
  source: '.scratch/kunden/prototype/liste/clickdummy.html',
  session: 'Kunden bauen',
  status: 'free',
  statusWord: 'Frei',
  openNotes: '2 offen',
  designWord: '',
  readOnly: false,
  hasSession: true,
  fileSource: true,
  ...fields
})

function mountRow(fields: Partial<StudioRow>) {
  const { wrapper } = mountWithApp(StudioPrototypeRow, { props: { row: row(fields), current: false } })
  mounted = wrapper
  return wrapper
}

describe('Zeile eines Prototyps (design-systems/10, D32)', () => {
  it('zeigt ohne Designsystem „n offen“ wie bisher', () => {
    const wrapper = mountRow({})
    const line = wrapper.get('.session')
    expect(line.text()).toContain('2 offen')
    expect(wrapper.find('[data-design-state]').exists()).toBe(false)
  })

  it.each(['Designsystem geändert', 'Tokens warten'])('zeigt „%s“ an der Stelle von „n offen“', (word) => {
    const wrapper = mountRow({ designWord: word })
    const line = wrapper.get('.session')
    expect(wrapper.get('[data-design-state]').text()).toBe(word)
    expect(line.text()).not.toContain('2 offen')
    // Punkt, Titel und Statuswort der Session bleiben sichtbar.
    expect(line.find('.status-dot').exists()).toBe(true)
    expect(line.get('.session-title').text()).toBe('Kunden bauen')
    expect(line.get('.status-word').text()).toBe('Frei')
  })

  it('zeigt das Wort auch ohne offene Rückmeldungen', () => {
    const wrapper = mountRow({ openNotes: '', designWord: 'Tokens warten' })
    expect(wrapper.get('[data-design-state]').text()).toBe('Tokens warten')
  })
})
