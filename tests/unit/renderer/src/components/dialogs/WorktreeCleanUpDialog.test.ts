import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeCleanUpDialog from '@src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { worktrees } from '@src/shared/contract/worktrees'
import type { CleanUpReason } from '@src/shared/git/worktree-cleanup'
import type { Session } from '@src/shared/session'
import { session } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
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
  return { wrapper, onClose, store: useWorktreeManagementStore() }
}

describe('Rückfrage „Aufräumen“ (Q18, Q25)', () => {
  function api(ignored: string[] = ['.env', 'node_modules/'], result?: CleanUpReason): FakeApi {
    const fake = createFakeApi()
    fake.answer(worktrees.cleanUpPreview, ({ path }) => ({ ok: true, path, branch: BRANCH, ignored, untracked: [] }))
    fake.answer(worktrees.cleanUp, () => (result ? { ok: false, reason: result } : { ok: true }))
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

  it('nennt nicht verfolgte Dateien zuerst unter „Geht verloren“ und sperrt das Aufräumen', async () => {
    const fake = api()
    fake.answer(worktrees.cleanUpPreview, ({ path }) => ({
      ok: true,
      path,
      branch: BRANCH,
      ignored: ['.env'],
      untracked: ['neu/Entwurf.txt']
    }))
    const { wrapper } = await open(fake)
    expect(facts(wrapper)).toContainEqual(['Geht verloren', 'neu/Entwurf.txt.env'])
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('nicht verfolgte Dateien')
  })

  it('der Fokus liegt auf „Abbrechen“, nicht auf „Aufräumen“', async () => {
    const { wrapper } = await open(api())
    expect((wrapper.get('button.cancel').element as HTMLButtonElement).autofocus).toBe(true)
    expect((wrapper.get('button.confirm').element as HTMLButtonElement).autofocus).toBe(false)
  })

  it('„Aufräumen“ räumt auf, schließt die Rückfrage und meldet „<name> aufgeräumt“ (worktree-management/18)', async () => {
    const fake = api()
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.cleanUp).toHaveBeenCalledWith({ path: PATH, end: [] })
    expect(store.cleaning).toBeUndefined()
    expect(useNoticesStore().notice?.text).toBe('terminal-35 aufgeräumt')
  })

  it('nennt freie Sessions unter „Wird beendet“ und schickt nur ihre IDs mit (Q38)', async () => {
    const fake = api([])
    const { wrapper, store } = await open(fake, [
      session({ id: 'frei', title: 'Zusammenführen', status: 'free', location: 'background', worktree: PATH }),
      session({ id: 'alt', title: 'Alt', status: 'ended', location: 'nowhere', worktree: PATH })
    ])
    expect(facts(wrapper)).toEqual([
      ['Ordner', PATH],
      ['Branch', BRANCH],
      ['Wird beendet', 'Zusammenführen'],
      ['Nicht mehr fortsetzbar', 'ZusammenführenAlt']
    ])
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.cleanUp).toHaveBeenCalledWith({ path: PATH, end: [sid('frei')] })
  })

  it('nach dem Zeitlimit heißt der Knopf „Erneut versuchen“ und versucht es noch einmal', async () => {
    const fake = api([], 'timeout')
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    const retry = wrapper.get('button.confirm')
    expect(retry.text()).toBe('Erneut versuchen')
    expect(retry.attributes('disabled')).toBeUndefined()
    fake.answer(worktrees.cleanUp, () => ({ ok: true }))
    await retry.trigger('click')
    await flushPromises()
    expect(fake.worktrees.cleanUp).toHaveBeenCalledTimes(2)
    expect(store.cleaning).toBeUndefined()
  })

  it('blieb der Branch, führt „Branch löschen …“ zur Rückfrage für branch -d; danach „<name> aufgeräumt“', async () => {
    const fake = api([])
    fake.answer(worktrees.cleanUp, () => ({ ok: false, reason: 'branch-kept', gitMessage: 'error: not fully merged' }))
    fake.answer(worktrees.deleteKeptBranch, () => ({ ok: true }))
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Der Worktree ist entfernt, der Branch blieb.')
    expect(wrapper.get('.git-message').text()).toBe('error: not fully merged')
    expect(wrapper.get('button.confirm').text()).toBe('Branch löschen …')
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.deleteKeptBranch).not.toHaveBeenCalled()
    expect(wrapper.get('button.confirm').text()).toBe('Branch löschen')
    expect(wrapper.get('h1').text()).toBe(`Branch ${BRANCH} löschen?`)
    expect(facts(wrapper)).toEqual([['Branch', BRANCH]])
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.deleteKeptBranch).toHaveBeenCalledWith({ branch: BRANCH })
    expect(store.cleaning).toBeUndefined()
    expect(useNoticesStore().notice?.text).toBe('terminal-35 aufgeräumt')
  })

  it('verweigert Git auch branch -d, steht der Grund mit seiner Zeile da, ohne zweiten Versuch', async () => {
    const fake = api([], 'branch-kept')
    fake.answer(worktrees.deleteKeptBranch, () => ({ ok: false, reason: 'refused', gitMessage: 'error: nein' }))
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Git hat das Löschen verweigert. Der Branch bleibt.')
    expect(wrapper.get('.git-message').text()).toBe('error: nein')
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
    expect(store.cleaning).toBe(PATH)
  })

  it('solange Git aufräumt, dreht sich die Anzeige neben „Wird aufgeräumt …“, und beide Knöpfe ruhen', async () => {
    const fake = api()
    let finish: (value: { ok: true }) => void = () => {}
    fake.answer(worktrees.cleanUp, () => new Promise((resolve) => (finish = resolve)))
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
    fake.answer(worktrees.cleanUp, () => ({ ok: false, reason: 'remove-refused', gitMessage: 'fatal: nein' }))
    const { wrapper, store } = await open(fake)
    store.cleanUp(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('.git-message').text()).toBe('fatal: nein')
  })

  it('kennt Git den Worktree nicht, lässt sie nichts aufräumen', async () => {
    const fake = createFakeApi()
    fake.answer(worktrees.cleanUpPreview, () => ({ ok: false, reason: 'unknown' }))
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
      expect(fake.worktrees.cleanUp).not.toHaveBeenCalled()
      wrapper.unmount()
    }
  })
})
