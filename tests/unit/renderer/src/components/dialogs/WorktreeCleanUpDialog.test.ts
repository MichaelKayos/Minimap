import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeCleanUpDialog from '@src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { git } from '@src/shared/contract/git'
import type { CleanUpReason } from '@src/shared/git/worktree-cleanup'
import type { Session } from '@src/shared/session'
import { session } from '@tests/unit/builders'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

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
async function open(api: FakeApi, sessions: Session[] = []) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionsStore().sessions = sessions
  const onClose = vi.fn()
  const { wrapper } = mountWithApp(WorktreeCleanUpDialog, { props: { path: PATH, onClose }, attach: true, api, pinia })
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
    const { wrapper } = await open(api(), [
      session({ id: 'a', title: 'Statusleiste', status: 'ended', worktree: PATH }),
      session({ id: 'b', title: 'Archiviert', status: 'ended', worktree: PATH, archived: true }),
      session({ id: 'c', title: 'Woanders', status: 'ended' })
    ])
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
    const quiet = await open(api([]))
    expect(facts(quiet.wrapper).map(([name]) => name)).toEqual(['Ordner', 'Branch'])
    quiet.wrapper.unmount()
    const many = Array.from({ length: 11 }, (_, index) => `datei-${index}`)
    const { wrapper } = await open(api(many))
    expect(
      wrapper
        .findAll('.ignored li')
        .map((one) => one.text())
        .at(-1)
    ).toBe('und 3 weitere')
  })

  it('der Fokus liegt auf „Abbrechen“, nicht auf „Aufräumen“', async () => {
    const { wrapper } = await open(api())
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
    expect((wrapper.get('button.confirm').element as HTMLButtonElement).autofocus).toBe(false)
  })

  it('„Aufräumen“ räumt auf und schließt die Rückfrage', async () => {
    const fake = api()
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.git.cleanUp).toHaveBeenCalledWith({ path: PATH })
    expect(store.cleaning).toBeUndefined()
  })

  it('solange Git aufräumt, dreht sich die Anzeige neben „Wird aufgeräumt …“, und beide Knöpfe ruhen', async () => {
    const fake = api()
    let finish: (value: { ok: true }) => void = () => {}
    fake.answer(git.cleanUp, () => new Promise((resolve) => (finish = resolve)))
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    expect(wrapper.find('.detail .spinner').exists()).toBe(false)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    const status = wrapper.get('.detail[role="status"]')
    expect(status.text()).toBe('Wird aufgeräumt …')
    expect(status.find('.spinner').exists()).toBe(true)
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button.cancel').attributes('disabled')).toBeDefined()
    finish({ ok: true })
    await flushPromises()
    expect(store.cleaning).toBeUndefined()
  })

  it('scheitert ein Schritt, bleibt sie offen, nennt den Grund und bietet kein zweites Mal an', async () => {
    const { wrapper, store } = await open(api([], 'remove-refused'))
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(store.cleaning).toBe(PATH)
    expect(wrapper.get('[role="alert"]').text()).toBe('Git hat das Entfernen verweigert. Der Worktree bleibt.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('verweigert Git das Entfernen, steht seine erste Zeile unter dem Grund (worktree-management/17)', async () => {
    const fake = api()
    fake.answer(git.cleanUp, () => ({ ok: false, reason: 'remove-refused', gitMessage: 'fatal: nein' }))
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('.git-message').text()).toBe('fatal: nein')
  })

  it('kennt Git den Worktree nicht, lässt sie nichts aufräumen', async () => {
    const fake = createFakeApi()
    fake.answer(git.cleanUpPreview, () => ({ ok: false, reason: 'unknown' }))
    const { wrapper } = await open(fake)
    expect(wrapper.get('[role="alert"]').text()).toBe('Git kennt diesen Worktree nicht mehr.')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('„Abbrechen“ und ✕ schließen ohne Aufräumen', async () => {
    for (const selector of ['button.cancel', 'button.close']) {
      const fake = api()
      const { wrapper, onClose } = await open(fake)
      await wrapper.get(selector).trigger('click')
      expect(onClose).toHaveBeenCalledOnce()
      expect(fake.git.cleanUp).not.toHaveBeenCalled()
      wrapper.unmount()
    }
  })
})
