import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, ref } from 'vue'
import { useBoardFilter } from '@src/renderer/src/composables/use-board-filter'
import type { Ticket } from '@src/shared/workflow/model'

const ticket = (path: string, title: string) =>
  ({ path, title, type: 'task', status: 'open', references: [], labels: [] }) as unknown as Ticket

function setup() {
  const feature = ref('f1')
  const navigation = reactive({
    query: '',
    openOnly: true,
    showArchived: false,
    setOpenOnly: vi.fn((value: boolean) => (navigation.openOnly = value))
  })
  const tickets = [ticket('a.md', 'Suche'), ticket('b.md', 'Export')]
  const filter = useBoardFilter(
    {
      feature: () => feature.value,
      tickets: () => tickets,
      sessionState: () => ({ phase: undefined }) as never,
      typeName: (type) => type
    },
    navigation
  )
  return { filter, navigation, feature }
}

describe('useBoardFilter: was das Board zeigt (infrastructure/27)', () => {
  it('ein Zähler filtert und schaltet beim zweiten Klick ab; ein anderes Feature setzt ihn zurück', async () => {
    const { filter, feature } = setup()
    filter.toggleAttention('running')
    expect(filter.attention.value).toBe('running')
    expect(filter.filtersActive.value).toBe(true)
    filter.toggleAttention('running')
    expect(filter.attention.value).toBeUndefined()
    filter.toggleAttention('needs-you')
    feature.value = 'f2'
    await nextTick()
    expect(filter.attention.value).toBeUndefined()
  })

  it('die Suche grenzt ein; Zurücksetzen leert Suche, Zähler und „Nur offene“', () => {
    const { filter, navigation } = setup()
    navigation.query = 'Such'
    expect(filter.shown.value.map(({ path }) => path)).toEqual(['a.md'])
    filter.toggleAttention('running')
    filter.resetFilters()
    expect(navigation.query).toBe('')
    expect(filter.attention.value).toBeUndefined()
    expect(navigation.setOpenOnly).toHaveBeenCalledWith(false)
    expect(filter.filtersActive.value).toBe(false)
  })
})
