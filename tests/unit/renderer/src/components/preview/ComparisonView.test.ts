import { it, expect, describe } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ComparisonView from '@src/renderer/src/components/preview/ComparisonView.vue'
import { documentDiff } from '@src/renderer/src/preview/document-diff'

const base = 'Anfang\nWeg\nEins\nZwei\nVersetzt\nDrei\nVier\nEnde'
const current = 'Anfang\nEins\nZwei\nDrei\nVier\nVersetzt\nEnde\nZusatz'

describe('Markdown-Vergleich', () => {
  it('unterscheidet leere Dateien von Ersetzungen und entfernt keine Einrückung', () => {
    expect(documentDiff('', 'Text').changes[0]?.kind).toBe('added')
    expect(documentDiff('Text', '').changes[0]?.kind).toBe('removed')
    expect(documentDiff('Teil\nA\nB', 'A\nB\n    Teil').changes.map((change) => change.kind)).toEqual([
      'removed',
      'added'
    ])
  })
  it('erkennt eine eindeutige Verschiebung als zusammengehörige Änderung', () => {
    const diff = documentDiff(base, current)
    expect(diff.changes.map((change) => change.kind)).toEqual(['removed', 'moved', 'added'])
    expect(diff.changes[1]!.edits).toHaveLength(2)
  })
  it('erhält die Auswahl beim Umschalten und hebt beide Positionen eines verschobenen Blocks hervor', async () => {
    const { wrapper } = mountWithApp(ComparisonView, { props: { base, current } })
    expect(wrapper.get('.comparison-base del').text()).toContain('Weg')
    await wrapper.get('.next-difference').trigger('click')
    expect(wrapper.get('.diff-count').text()).toContain('Verschoben')
    expect(wrapper.get('.comparison-base del').text()).toContain('Versetzt')
    expect(wrapper.get('.comparison-current ins').text()).toContain('Versetzt')
    await wrapper.get('.show-words').trigger('click')
    expect(wrapper.get('.diff-count').text()).toContain('Verschoben')
    await wrapper.get('.next-difference').trigger('click')
    expect(wrapper.get('.diff-count').text()).toContain('Eingefügt')
    await wrapper.get('.show-source').trigger('click')
    expect(wrapper.get('.comparison-current ins').text()).toMatch(/8\s+Zusatz/)
    await wrapper.get('.next-difference').trigger('click')
    expect(wrapper.get('.diff-count').text()).toContain('Entfernt')
    wrapper.unmount()
  })
  it.each([
    ['p', 'Im Wasser ist alt.'],
    ['h2', '## Das ist alt'],
    ['li', '- Im Wasser ist alt'],
    ['td', '| Messung |\n| --- |\n| Im Wasser ist alt |']
  ] as const)('markiert nur das abweichende Wort in %s', async (tag, source) => {
    const { wrapper } = mountWithApp(ComparisonView, { props: { base: source, current: source.replace('alt', 'neu') } })
    await wrapper.get('.show-words').trigger('click')
    expect(wrapper.get(tag + ' del').text()).toBe('alt')
    expect(wrapper.get(tag + ' ins').text()).toBe('neu')
    wrapper.unmount()
  })
  it('erzeugt weder HTML noch aktive Medien aus fremden Texten', async () => {
    const { wrapper } = mountWithApp(ComparisonView, {
      props: {
        base: 'eins',
        current: '<script>test()</script> ![Bild](https://example.org/a.png) [Ziel](https://example.org)'
      }
    })
    await wrapper.get('.show-words').trigger('click')
    expect(wrapper.find('img,a,iframe,script,svg').exists()).toBe(false)
    expect(wrapper.text()).toContain('Bild')
    wrapper.unmount()
  })
  it('begrenzt lange Vergleiche und meldet verschwindende Änderungen', async () => {
    const { wrapper } = mountWithApp(ComparisonView, { props: { base: '', current: 'Lange Zeile\n'.repeat(10000) } })
    expect(wrapper.get('.comparison-current').text().length).toBeLessThan(2000)
    await wrapper.get('.show-words').trigger('click')
    expect(wrapper.find('.excerpt-hint').exists()).toBe(true)
    await wrapper.setProps({ current: '' })
    expect(wrapper.find('.next-difference').exists()).toBe(false)
    expect(wrapper.text()).toContain('gleich')
    wrapper.unmount()
  })
})
