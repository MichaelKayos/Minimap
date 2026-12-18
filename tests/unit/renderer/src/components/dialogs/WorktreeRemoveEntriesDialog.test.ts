import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeRemoveEntriesDialog from '@src/renderer/src/components/dialogs/WorktreeRemoveEntriesDialog.vue'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { worktrees } from '@src/shared/contract/worktrees'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Die Angaben der Rückfrage als Paare aus Name und Wert. */
function facts(wrapper: { findAll(selector: string): { text(): string }[] }): string[][] {
  const values = wrapper.findAll('dd').map((one) => one.text())
  return wrapper.findAll('dt').map((name, index) => [name.text(), values[index] ?? ''])
}

/** Öffnet die Rückfrage, nachdem die API steht: Sie liest beim Öffnen. */
async function open(api: FakeApi) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const onClose = vi.fn()
  const { wrapper } = mountWithApp(WorktreeRemoveEntriesDialog, { props: { onClose }, attach: true, api, pinia })
  mounted = wrapper
  await flushPromises()
  return { wrapper, onClose, store: useWorktreeManagementStore() }
}

describe('Rückfrage „Eintrag entfernen …“ (Q30)', () => {
  const entries = [
    { path: '/repo.worktrees/board-09', branch: 'minimap/board/09-x' },
    { path: '/repo.worktrees/fremd', branch: null }
  ]

  function api(listed = entries): FakeApi {
    const fake = createFakeApi()
    fake.answer(worktrees.removeEntriesPreview, () => ({ ok: true, entries: listed }))
    fake.answer(worktrees.removeEntries, () => ({ ok: true }))
    return fake
  }

  it('nennt alle Einträge, die verschwinden, und die Branches, die bleiben', async () => {
    const { wrapper } = await open(api())
    expect(wrapper.get('h1').text()).toBe('2 Einträge entfernen?')
    expect(facts(wrapper)).toEqual([
      ['Ordner fehlen', '/repo.worktrees/board-09/repo.worktrees/fremd'],
      ['Bleibt', 'minimap/board/09-x']
    ])
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
  })

  it('„Entfernen“ schickt genau die genannten Einträge', async () => {
    const fake = api()
    const { wrapper, store } = await open(fake)
    store.removeEntry('/repo.worktrees/board-09')
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.removeEntries).toHaveBeenCalledWith({ paths: entries.map(({ path }) => path) })
    expect(store.removingEntries).toBe(false)
  })

  it('solange Git entfernt, dreht sich die Anzeige neben „Wird entfernt …“', async () => {
    const fake = api()
    let finish: (value: { ok: true }) => void = () => {}
    fake.answer(worktrees.removeEntries, () => new Promise((resolve) => (finish = resolve)))
    const { wrapper, store } = await open(fake)
    store.removeEntry('/repo.worktrees/board-09')
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    const status = wrapper.get('.detail[role="status"]')
    expect(status.text()).toBe('Wird entfernt …')
    expect(status.find('.spinner').exists()).toBe(true)
    finish({ ok: true })
    await flushPromises()
    expect(store.removingEntries).toBe(false)
  })

  it('ohne verwaisten Eintrag gibt es nichts zu entfernen', async () => {
    const { wrapper } = await open(api([]))
    expect(wrapper.text()).toContain('Kein Eintrag zu entfernen.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('haben sich die Einträge geändert, sagt sie das', async () => {
    const fake = api()
    fake.answer(worktrees.removeEntries, () => ({ ok: false, reason: 'changed' }))
    const { wrapper } = await open(fake)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Die Einträge haben sich geändert. Nichts wurde entfernt.')
  })
})
