import { defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import CostSortHeader from '@src/renderer/src/components/costs/CostSortHeader.vue'
import { sortRows, type SortColumn, type SortState } from '@src/renderer/src/costs/table-sort'
import { mountWithApp } from '@tests/unit/mount'

type Key = 'title' | 'tokens' | 'action'
const rows = [
  { title: 'Bau', tokens: 5 },
  { title: 'Abnahme', tokens: 9 },
  { title: 'Clickdummy', tokens: 1 }
]

/** Eine Tabelle wie auf den Kostenseiten: Der Kopf sortiert, die Zeilen und Köpfe zeichnen neu. */
const Table = defineComponent({
  setup() {
    const sort = ref<SortState<Key>>({ key: 'tokens', direction: 'descending' })
    const columns = (): SortColumn<Key>[] => [
      { key: 'title', label: 'Ticket', sortable: true, firstDirection: 'ascending' },
      { key: 'tokens', label: 'Tokens', sortable: true, align: 'end' },
      { key: 'action', label: 'Aktion', hiddenLabel: true }
    ]
    return () =>
      h('table', [
        h(CostSortHeader, {
          columns: columns(),
          sort: sort.value,
          // `h` kennt den Typparameter der Komponente nicht.
          onSort: (next: SortState) => (sort.value = next as SortState<Key>)
        }),
        h(
          'tbody',
          sortRows(rows, sort.value, (row, key) => (key === 'action' ? undefined : row[key])).map((row) =>
            h('tr', { key: row.title }, [h('td', row.title), h('td', String(row.tokens)), h('td')])
          )
        )
      ])
  }
})

const titles = (wrapper: ReturnType<typeof mountWithApp>['wrapper']) =>
  wrapper.findAll('tbody tr').map((row) => row.find('td').text())

describe('Sortierbarer Tabellenkopf (kosten/07)', () => {
  it('macht sortierbare Köpfe zu Knöpfen, aria-sort nur an der sortierten Spalte', () => {
    const { wrapper } = mountWithApp(Table)
    const heads = wrapper.findAll('th')
    expect(heads.map((head) => head.attributes('scope'))).toEqual(['col', 'col', 'col'])
    expect(heads.map((head) => head.attributes('aria-sort'))).toEqual([undefined, 'descending', undefined])
    expect(heads.map((head) => head.find('button').exists())).toEqual([true, true, false])
    expect(heads[1]!.classes()).toContain('end')
    expect(heads[2]!.get('span').classes()).toContain('visually-hidden')
    expect(heads[1]!.get('button').text()).toBe('Tokens ↓')
    expect(heads[1]!.get('[aria-hidden="true"]').text()).toBe('↓')
  })

  it('kehrt die Richtung derselben Spalte um und sortiert die Zeilen', async () => {
    const { wrapper } = mountWithApp(Table)
    expect(titles(wrapper)).toEqual(['Abnahme', 'Bau', 'Clickdummy'])
    await wrapper.findAll('th')[1]!.get('button').trigger('click')
    expect(wrapper.findAll('th')[1]!.attributes('aria-sort')).toBe('ascending')
    expect(titles(wrapper)).toEqual(['Clickdummy', 'Bau', 'Abnahme'])
    await wrapper.findAll('th')[0]!.get('button').trigger('click')
    expect(wrapper.findAll('th').map((head) => head.attributes('aria-sort'))).toEqual([
      'ascending',
      undefined,
      undefined
    ])
    expect(titles(wrapper)).toEqual(['Abnahme', 'Bau', 'Clickdummy'])
  })

  it('lässt den Fokus nach dem Sortieren auf dem gedrückten Knopf', async () => {
    const { wrapper } = mountWithApp(Table, { attach: true })
    for (const index of [0, 0, 1]) {
      const button = wrapper.findAll('th')[index]!.get('button')
      ;(button.element as HTMLElement).focus()
      await button.trigger('click')
      await new Promise((resolve) => setTimeout(resolve))
      expect(document.activeElement).toBe(wrapper.findAll('th')[index]!.get('button').element)
    }
  })

  it('holt den Fokus zurück, wenn der Knopf ihn beim Neuzeichnen verliert', async () => {
    const { wrapper } = mountWithApp(Table, { attach: true })
    const button = wrapper.findAll('th')[0]!.get('button').element as HTMLButtonElement
    button.focus()
    button.click()
    // So verliert ihn ein Knopf, wenn die Seite beim Sortieren kurz einen Ladehinweis setzt.
    button.blur()
    await new Promise((resolve) => setTimeout(resolve))
    expect(document.activeElement).toBe(button)
  })
})
