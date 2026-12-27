import { effectScope, nextTick, ref } from 'vue'
import { expect, it, vi } from 'vitest'
import { usePluginLists } from '@src/renderer/src/composables/use-plugin-lists'

const opener = {} as HTMLElement

function setUp() {
  const shown = ref('studio')
  const lists = effectScope().run(() => usePluginLists(() => shown.value))!
  const list = { showAddMenu: vi.fn() }
  return { shown, list, ...lists }
}

it('das Plus einer geladenen Liste wirkt sofort', () => {
  const { keepList, addIn, list } = setUp()
  keepList('studio')(list)
  addIn('studio', opener)
  expect(list.showAddMenu).toHaveBeenCalledExactlyOnceWith(opener)
})

it('lädt die Liste noch, wirkt der Klick einmal, sobald sie da ist', () => {
  const { keepList, addIn, list } = setUp()
  addIn('studio', opener)
  addIn('studio', opener)
  keepList('whiteboards')({ showAddMenu: () => expect.unreachable() })
  keepList('studio')(list)
  keepList('studio')(list)
  expect(list.showAddMenu).toHaveBeenCalledExactlyOnceWith(opener)
})

it('wer inzwischen einen anderen Bereich wählt, will es nicht mehr', async () => {
  const { shown, keepList, addIn, list } = setUp()
  addIn('studio', opener)
  shown.value = 'explorer'
  await nextTick()
  shown.value = 'studio'
  keepList('studio')(list)
  expect(list.showAddMenu).not.toHaveBeenCalled()
})
