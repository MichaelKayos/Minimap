import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreePrepareDialog from '@src/renderer/src/components/dialogs/WorktreePrepareDialog.vue'
import { useWorktreePreparationStore, type Preparing } from '@src/renderer/src/stores/worktree-preparation'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const PATH = '/repo.worktrees/07-slug'

/** Der Dialog „Vorbereiten“ mit dem Stand des Stores (worktree-management/20). */
async function open(preparing: Preparing, api: FakeApi = createFakeApi()) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useWorktreePreparationStore()
  store.preparing = preparing
  const { wrapper } = mountWithApp(WorktreePrepareDialog, { props: { preparing }, attach: true, api, pinia })
  mounted = wrapper
  await flushPromises()
  return { wrapper, store, api }
}

describe('Dialog „Vorbereiten“ (worktree-management/20)', () => {
  it('nennt den laufenden Schritt als Wort mit Anzeige; „Abbrechen“ bricht genau diese Vorbereitung ab', async () => {
    const { wrapper, api } = await open({ path: PATH, requestId: 3, state: 'running', phase: 'copying' })
    expect(wrapper.get('h1').text()).toBe('07-slug vorbereiten')
    const status = wrapper.get('[role="status"]')
    expect(status.text()).toBe('Dateien werden kopiert')
    expect(status.find('.spinner').exists()).toBe(true)
    await wrapper.get('.cancel').trigger('click')
    expect(api.git.cancelPreparation).toHaveBeenCalledWith({ requestId: 3 })
  })

  it('fragt nach den Befehlen wie im Aufbau, aber ohne „Ohne Vorbereitung starten“; „Ausführen“ führt sie aus', async () => {
    const { wrapper, api } = await open({
      path: PATH,
      requestId: 3,
      state: 'asking',
      commands: ['npm ci'],
      origins: [{ file: 'package-lock.json', command: 'npm ci' }]
    })
    expect(wrapper.get('[role="status"]').text()).toBe('Befehle der Vorbereitung ausführen?')
    expect(wrapper.get('.commands').text()).toBe('npm ci')
    const labels = wrapper.findAll('.approval button').map((button) => button.text())
    expect(labels).toEqual(['Abbrechen', 'Ausführen'])
    api.git.prepareWorktree.mockReturnValue(new Promise(() => {}))
    await wrapper.findAll('.approval button')[1]!.trigger('click')
    expect(api.git.prepareWorktree).toHaveBeenCalledWith(expect.objectContaining({ path: PATH, approved: ['npm ci'] }))
  })

  it('gescheitert: der Grund als Meldung und „Schließen“', async () => {
    const { wrapper, store } = await open({
      path: PATH,
      requestId: 3,
      state: 'failed',
      phase: 'setup',
      failure: '„npm ci“ endete mit Code 1.'
    })
    expect(wrapper.get('[role="status"]').text()).toBe('Worktree konnte nicht vorbereitet werden')
    expect(wrapper.get('[role="alert"]').text()).toBe('„npm ci“ endete mit Code 1.')
    await wrapper
      .findAll('.actions button')
      .find((button) => button.text() === 'Schließen')!
      .trigger('click')
    expect(store.preparing).toBeUndefined()
  })
})
