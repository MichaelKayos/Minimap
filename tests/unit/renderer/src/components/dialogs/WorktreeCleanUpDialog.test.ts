import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import WorktreeCleanUpDialog from '../../../../../../src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue'
import WorktreeRemoveEntriesDialog from '../../../../../../src/renderer/src/components/dialogs/WorktreeRemoveEntriesDialog.vue'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useWorktreesStore } from '../../../../../../src/renderer/src/stores/worktrees'
import { git } from '../../../../../../src/shared/contract/git'
import type { CleanUpReason } from '../../../../../../src/shared/git/worktree-cleanup'
import type { Session } from '../../../../../../src/shared/session'
import { session } from '../../../../builders'
import { createFakeApi, type FakeApi } from '../../../../fake-api'
import { mountWithApp } from '../../../../mount'

const PATH = '/repo.worktrees/terminal-35'
const BRANCH = 'minimap/terminal/35-a'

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
async function open(
  component: typeof WorktreeCleanUpDialog | typeof WorktreeRemoveEntriesDialog,
  api: FakeApi,
  sessions: Session[] = [],
  props: object = {}
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionsStore().sessions = sessions
  const onClose = vi.fn()
  const { wrapper } = mountWithApp(component as Component, { props: { ...props, onClose }, attach: true, api, pinia })
  mounted = wrapper
  await flushPromises()
  return { wrapper, onClose, store: useWorktreesStore() }
}

describe('Rückfrage „Aufräumen“ (Q18, Q25)', () => {
  function api(ignored: string[] = ['.env', 'node_modules/'], result?: CleanUpReason): FakeApi {
    const fake = createFakeApi()
    fake.answer(git.cleanUpPreview, ({ path }) => ({ ok: true, path, branch: BRANCH, ignored }))
    fake.answer(git.cleanUp, () => (result ? { ok: false, reason: result } : { ok: true }))
    return fake
  }

  it('nennt Ordner, Branch, die Sessions, die sich nicht mehr fortsetzen lassen, und die ignorierten Dateien', async () => {
    const { wrapper } = await open(
      WorktreeCleanUpDialog,
      api(),
      [
        session({ id: 'a', title: 'Statusleiste', status: 'ended', worktree: PATH }),
        session({ id: 'b', title: 'Archiviert', status: 'ended', worktree: PATH, archived: true }),
        session({ id: 'c', title: 'Woanders', status: 'ended' })
      ],
      { path: PATH }
    )
    expect(wrapper.get('dialog').attributes('role')).toBe('alertdialog')
    expect(wrapper.get('h1').text()).toBe('terminal-35 aufräumen?')
    expect(facts(wrapper)).toEqual([
      ['Ordner', PATH],
      ['Branch', BRANCH],
      ['Nicht mehr fortsetzbar', 'StatusleisteArchiviert'],
      ['Geht verloren', '.envnode_modules/']
    ])
  })

  it('ohne Sessions und ignorierte Dateien fehlen beide Angaben; lange Listen enden mit „und n weitere“', async () => {
    const quiet = await open(WorktreeCleanUpDialog, api([]), [], { path: PATH })
    expect(facts(quiet.wrapper).map(([name]) => name)).toEqual(['Ordner', 'Branch'])
    quiet.wrapper.unmount()
    const many = Array.from({ length: 11 }, (_, index) => `datei-${index}`)
    const { wrapper } = await open(WorktreeCleanUpDialog, api(many), [], { path: PATH })
    expect(
      wrapper
        .findAll('.ignored li')
        .map((one) => one.text())
        .at(-1)
    ).toBe('und 3 weitere')
  })

  it('der Fokus liegt auf „Abbrechen“, nicht auf „Aufräumen“', async () => {
    const { wrapper } = await open(WorktreeCleanUpDialog, api(), [], { path: PATH })
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
    expect((wrapper.get('button.confirm').element as HTMLButtonElement).autofocus).toBe(false)
  })

  it('„Aufräumen“ räumt auf und schließt die Rückfrage', async () => {
    const fake = api()
    const { wrapper, store } = await open(WorktreeCleanUpDialog, fake, [], { path: PATH })
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.git.cleanUp).toHaveBeenCalledWith({ path: PATH })
    expect(store.cleaning).toBeUndefined()
  })

  it('scheitert ein Schritt, bleibt sie offen, nennt den Grund und bietet kein zweites Mal an', async () => {
    const { wrapper, store } = await open(WorktreeCleanUpDialog, api([], 'remove-refused'), [], { path: PATH })
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(store.cleaning).toBe(PATH)
    expect(wrapper.get('[role="alert"]').text()).toBe('Git hat das Entfernen verweigert. Der Worktree bleibt.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('kennt Git den Worktree nicht, lässt sie nichts aufräumen', async () => {
    const fake = createFakeApi()
    fake.answer(git.cleanUpPreview, () => ({ ok: false, reason: 'unknown' }))
    const { wrapper } = await open(WorktreeCleanUpDialog, fake, [], { path: PATH })
    expect(wrapper.get('[role="alert"]').text()).toBe('Git kennt diesen Worktree nicht mehr.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('„Abbrechen“ und ✕ schließen ohne Aufräumen', async () => {
    for (const selector of ['button.cancel', 'button.close']) {
      const fake = api()
      const { wrapper, onClose } = await open(WorktreeCleanUpDialog, fake, [], { path: PATH })
      await wrapper.get(selector).trigger('click')
      expect(onClose).toHaveBeenCalledOnce()
      expect(fake.git.cleanUp).not.toHaveBeenCalled()
      wrapper.unmount()
    }
  })
})

describe('Rückfrage „Eintrag entfernen …“ (Q30)', () => {
  const entries = [
    { path: '/repo.worktrees/board-09', branch: 'minimap/board/09-x' },
    { path: '/repo.worktrees/fremd', branch: null }
  ]

  function api(listed = entries): FakeApi {
    const fake = createFakeApi()
    fake.answer(git.removeEntriesPreview, () => ({ ok: true, entries: listed }))
    fake.answer(git.removeEntries, () => ({ ok: true }))
    return fake
  }

  it('nennt alle Einträge, die verschwinden, und die Branches, die bleiben', async () => {
    const { wrapper } = await open(WorktreeRemoveEntriesDialog, api())
    expect(wrapper.get('h1').text()).toBe('2 Einträge entfernen?')
    expect(facts(wrapper)).toEqual([
      ['Ordner fehlen', '/repo.worktrees/board-09/repo.worktrees/fremd'],
      ['Bleibt', 'minimap/board/09-x']
    ])
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
  })

  it('„Entfernen“ schickt genau die genannten Einträge', async () => {
    const fake = api()
    const { wrapper, store } = await open(WorktreeRemoveEntriesDialog, fake)
    store.removeEntry('/repo.worktrees/board-09')
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.git.removeEntries).toHaveBeenCalledWith({ paths: entries.map(({ path }) => path) })
    expect(store.removingEntries).toBe(false)
  })

  it('ohne verwaisten Eintrag gibt es nichts zu entfernen', async () => {
    const { wrapper } = await open(WorktreeRemoveEntriesDialog, api([]))
    expect(wrapper.text()).toContain('Kein Eintrag zu entfernen.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('haben sich die Einträge geändert, sagt sie das', async () => {
    const fake = api()
    fake.answer(git.removeEntries, () => ({ ok: false, reason: 'changed' }))
    const { wrapper } = await open(WorktreeRemoveEntriesDialog, fake)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Die Einträge haben sich geändert. Nichts wurde entfernt.')
  })
})
