// „Sandbox löschen …“ an der Karte der Startseite (sandbox-projekt/08): Rückfrage, Fortschritt, Fokus und Gründe.
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import type { RecentEnvironment } from '@src/shared/environment'
import { de } from '@src/shared/i18n/de'
import type { SandboxRemoveReply, SandboxWorkReply } from '@src/shared/sandbox/removal'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'
// Die Rückfrage lädt die Seite erst beim Fragen; hier ist sie schon da.
import '@src/renderer/src/components/start/SandboxRemoveDialog.vue'

const words = de.sandbox
const box: RecentEnvironment = { name: 'Sandbox a', path: '/sandboxes/sandbox-a', openedAt: 2, sandbox: true }
const project: RecentEnvironment = { name: 'Nordlicht', path: '/projekte/Nordlicht', openedAt: 1 }

async function mountPage(sandbox: NonNullable<FakeApiOverrides['sandbox']> = {}) {
  const mounted = mountWithApp(StartPage, {
    attach: true,
    api: {
      environments: { recent: () => Promise.resolve([box, project]) },
      sessions: { overviews: () => Promise.resolve({}) },
      sandbox: {
        orphans: async () => [],
        removing: async () => [],
        changes: async () => ({ commits: 0, stashes: 0, files: 2, drafts: 0, worktrees: 1, total: 3 }),
        work: async () => ({ sessions: 1, terminals: 0 }),
        ...sandbox
      }
    }
  })
  await flushPromises()
  const { wrapper } = mounted
  const trash = () => wrapper.get('.cards .remove')
  const ask = async () => {
    ;(trash().element as HTMLElement).focus()
    await trash().trigger('click')
    await flushPromises()
  }
  return { ...mounted, trash, ask }
}

it('fragt mit Änderungen und Laufendem; Abbrechen löscht nichts und gibt den Fokus zurück', async () => {
  const { wrapper, api, ask, trash } = await mountPage()
  await ask()
  const dialog = wrapper.get('.sandbox-remove')
  expect(dialog.get('.detail').text()).toBe('2 Änderungen · 1 Worktree · 1 Session läuft')
  expect(dialog.get('.danger').text()).toBe(words.quit.stopAndRemove)
  expect(dialog.get('.close').attributes('aria-label')).toBe(de.sessionDialogs.closeDialog)
  await dialog.get('.cancel').trigger('click')
  await flushPromises()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  expect(document.activeElement).toBe(trash().element)
  expect(api.sandbox.remove).not.toHaveBeenCalled()
})

it('löscht nach der Zustimmung; danach steht der Fokus auf dem nächsten Eintrag', async () => {
  let finish!: (reply: SandboxRemoveReply) => void
  const { wrapper, api, ask } = await mountPage({ remove: () => new Promise((resolve) => (finish = resolve)) })
  await ask()
  await wrapper.get('.sandbox-remove .danger').trigger('click')
  expect(api.sandbox.remove).toHaveBeenCalledExactlyOnceWith(box.path)
  api.emit('sandbox.removingChanged', [box.path])
  await flushPromises()
  const card = wrapper.get('.cards .card')
  expect(card.attributes('disabled')).toBeDefined()
  expect(card.get('.doing').text()).toBe(words.removal.removing)
  expect(wrapper.get('main > [role="status"]').text()).toBe(`Sandbox a: ${words.removal.removing}`)
  api.emit('environments.recentChanged', [project])
  api.emit('sandbox.removingChanged', [])
  finish({ deleted: true })
  await flushPromises()
  expect(wrapper.findAll('.cards .card')).toHaveLength(1)
  expect(document.activeElement).toBe(wrapper.get('.cards .card').element)
  expect(wrapper.find('.notice.error').exists()).toBe(false)
})

it('fragt sofort und sperrt „Löschen“, bis beides da ist; die Karte bleibt, wie sie ist', async () => {
  let answer!: (reply: SandboxWorkReply) => void
  const { wrapper, api, ask } = await mountPage({ work: () => new Promise((resolve) => (answer = resolve)) })
  await ask()
  const dialog = wrapper.get('.sandbox-remove')
  expect(dialog.get('h1').text()).toBe(words.orphan.removeTitle(box.name))
  expect(dialog.get('.detail').text()).toBe(`2 Änderungen · 1 Worktree · ${words.removal.checking}`)
  expect(dialog.get('.detail').attributes()).toMatchObject({ 'aria-live': 'polite', 'aria-busy': 'true' })
  expect(dialog.get('.danger').attributes('disabled')).toBeDefined()
  await dialog.get('.danger').trigger('click')
  expect(api.sandbox.remove).not.toHaveBeenCalled()
  expect(wrapper.find('.cards .doing').exists()).toBe(false)
  answer({ sessions: 0, terminals: 0 })
  await flushPromises()
  expect(dialog.get('.detail').text()).toBe('2 Änderungen · 1 Worktree')
  expect(dialog.get('.detail').attributes('aria-busy')).toBe('false')
  expect(dialog.get('.danger').attributes('disabled')).toBeUndefined()
  expect(dialog.get('.danger').text()).toBe(words.orphan.remove)
})

it('bleibt gesperrt, solange nur die Änderungen fehlen', async () => {
  const { wrapper, ask } = await mountPage({ changes: () => new Promise(() => {}) })
  await ask()
  expect(wrapper.get('.sandbox-remove .detail').text()).toBe(`1 Session läuft · ${words.removal.checking}`)
  expect(wrapper.get('.sandbox-remove .danger').attributes('disabled')).toBeDefined()
})

it('lässt sich vor der Antwort mit Esc abbrechen; die späte Antwort zeigt nichts mehr', async () => {
  let answer!: (reply: SandboxWorkReply) => void
  const { wrapper, ask, trash } = await mountPage({ work: () => new Promise((resolve) => (answer = resolve)) })
  await ask()
  await wrapper.get('.sandbox-remove').trigger('cancel')
  await flushPromises()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  expect(document.activeElement).toBe(trash().element)
  answer({ reason: 'foreign-writer' })
  await flushPromises()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  expect(wrapper.find('.notice.error').exists()).toBe(false)
})

it('lässt den Grund stehen, wenn danach die Antwort einer abgebrochenen Frage kommt', async () => {
  const answers: ((reply: SandboxWorkReply) => void)[] = []
  const { wrapper, ask } = await mountPage({ work: () => new Promise((resolve) => answers.push(resolve)) })
  await ask()
  await wrapper.get('.sandbox-remove .cancel').trigger('click')
  await ask()
  answers[1]!({ reason: 'foreign-writer' })
  await flushPromises()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  answers[0]!({ sessions: 0, terminals: 0 })
  await flushPromises()
  expect(wrapper.get('.notice.error p').text()).toBe(words.removeFailed['foreign-writer'])
})

it('zeigt beim Öffnen der Startseite schon, was ein anderes Fenster gerade löscht', async () => {
  const { wrapper } = await mountPage({ removing: async () => [box.path] })
  expect(wrapper.get('.cards .card').text()).toContain(words.removal.removing)
})

it.each(['foreign-writer', 'busy'] as const)('nennt den Grund %s, und die Karte bleibt', async (reason) => {
  const { wrapper, ask } = await mountPage({ remove: async () => ({ reason }) })
  await ask()
  await wrapper.get('.sandbox-remove .danger').trigger('click')
  await flushPromises()
  expect(wrapper.get('.notice.error p').text()).toBe(words.removeFailed[reason])
  expect(wrapper.findAll('.cards .card')).toHaveLength(2)
  expect(document.activeElement).toBe(wrapper.get('.cards .card').element)
})

it('schließt die Frage, wo Fremdes arbeitet, und nennt den Grund; der Fokus geht zurück', async () => {
  const { wrapper, ask, trash } = await mountPage({ work: async () => ({ reason: 'foreign-writer' }) })
  await ask()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  expect(wrapper.get('.notice.error p').text()).toBe(words.removeFailed['foreign-writer'])
  expect(document.activeElement).toBe(trash().element)
})

it('setzt den Fokus nach dem Schließen des Hinweises auf die Karte, an der er zuletzt war', async () => {
  const { wrapper, ask } = await mountPage({ work: async () => ({ reason: 'foreign-writer' }) })
  await ask()
  const close = wrapper.get('.notice.error button')
  ;(close.element as HTMLElement).focus()
  await close.trigger('click')
  await flushPromises()
  expect(wrapper.find('.notice.error').exists()).toBe(false)
  expect(document.activeElement).toBe(wrapper.get('.cards .card').element)
})

it('schließt die Frage, wenn es die Sandbox inzwischen nicht mehr gibt', async () => {
  const { wrapper, api, ask } = await mountPage()
  await ask()
  api.emit('environments.recentChanged', [project])
  await flushPromises()
  expect(wrapper.find('.sandbox-remove').exists()).toBe(false)
  expect(document.activeElement).toBe(wrapper.get('.cards .card').element)
})
