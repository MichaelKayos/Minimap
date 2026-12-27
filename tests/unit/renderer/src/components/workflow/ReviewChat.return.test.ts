import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { inbox } from '@src/shared/contract/inbox'
import type { ReviewQuestion } from '@src/shared/workflow/review-thread'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useReviewChatStore } from '@src/renderer/src/stores/review-chat'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useReviewReturnStore } from '@src/renderer/src/stores/work-context-review-return'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import ReviewChat from '@src/renderer/src/components/workflow/ReviewChat.vue'
import { openBoard, ticket } from './workflow-fixture'
import type { EntryPath } from '@src/shared/brands'

// Der Prüfchat in der gemeinsamen rechten Fläche und der Rückweg zum Arbeitsstand (M15, Ticket 77; D53).

const git = '.scratch/git/issues/84-leiste.md'
const frame = '.scratch/rahmen/issues/84-fokus.md'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
let close: () => void
afterEach(() => close?.())

function setup() {
  const api = createFakeApi()
  api.answer(inbox.reviewThread, () => ({ reason: 'missing' }))
  const ask = vi.fn<(question: ReviewQuestion) => void>()
  api.answer(inbox.askReview, (question) => {
    ask(question)
    return { reason: 'unavailable' }
  })
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()
  return { api, opener, ask }
}

it('gibt beim Schließen den vorherigen Inhalt, den Fokus und den Entwurf zurück', async () => {
  const { api, opener, ask } = setup()
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => {
    wrapper.unmount()
    opener.remove()
  }
  const store = useReviewChatStore()
  const drawer = useDrawerStore()
  expect(drawer.rightExpanded).toBe(false)
  store.open(git)
  await flushPromises()
  expect(drawer.rightExpanded).toBe(true)
  await wrapper.get('textarea').setValue('Warum fehlt der Status?')
  await wrapper.get('.close-review-chat').trigger('click')
  expect(store.selected).toBeUndefined()
  expect(drawer.rightExpanded).toBe(false)
  expect(document.activeElement).toBe(opener)
  expect(store.drafts.get(git)?.body).toBe('Warum fehlt der Status?')
  expect(ask).not.toHaveBeenCalled()
})

it('trennt Entwürfe zweier Tickets mit Nummer 84 und zweier Projekte', async () => {
  const { api } = setup()
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  const store = useReviewChatStore()
  const environment = useEnvironmentStore()
  environment.environment = { name: 'repo', path: '/repo' }
  store.drafts.set(git, { body: 'Leiste', recipient: '' })
  store.drafts.set(frame, { body: 'Fokus', recipient: '' })
  store.open(git)
  await flushPromises()
  environment.environment = { name: 'atlas', path: '/atlas' }
  await flushPromises()
  expect(store.selected).toBeUndefined()
  expect(store.drafts.get(git)).toBeUndefined()
  environment.environment = { name: 'repo', path: '/repo' }
  await flushPromises()
  expect(store.drafts.get(git)?.body).toBe('Leiste')
  expect(store.drafts.get(frame)?.body).toBe('Fokus')
})

it('schließt den Prüfchat beim Rückweg zum Arbeitsstand; der Entwurf der Session bleibt gemeldet', async () => {
  const { api } = setup()
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  openBoard({ tickets: [ticket('84', { path: git as EntryPath, stage: 'verify' })] })
  const contexts = useWorkContextsStore()
  contexts.loaded = true
  contexts.contexts = [{ id, title: 'Git-Leiste' } as never]
  const view = useViewStore()
  await view.navigate({ type: 'workContext', id })
  const drawer = useDrawerStore()
  drawer.revealRight()
  drawer.rightDraft = true
  const returning = useReviewReturnStore()
  returning.open(id, git, 0)
  await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: git }))
  const store = useReviewChatStore()
  store.open(git)
  store.drafts.set(git, { body: 'Prüffrage', recipient: '' })
  await returning.back()
  expect(view.view).toEqual({ kind: 'workContext', id })
  expect(store.selected).toBeUndefined()
  // Breit: die Leiste war vorher offen und zeigt wieder ihren Inhalt.
  expect(drawer.rightExpanded).toBe(true)
  expect(drawer.rightDraft).toBe(true)
  expect(store.drafts.get(git)?.body).toBe('Prüffrage')
})

it('kontaktiert erst beim Senden einen Agenten und sendet nur den Text, keinen Arbeitsstand', async () => {
  const { api, ask } = setup()
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  const store = useReviewChatStore()
  store.open(git)
  store.drafts.set(git, { body: 'Prüffrage', recipient: 'agent:umsetzung' })
  await flushPromises()
  expect(ask).not.toHaveBeenCalled()
  await store.send(git, 'agent:umsetzung', 'Prüffrage')
  expect(ask).toHaveBeenCalledOnce()
  const sent = ask.mock.calls[0]![0]
  expect(Object.keys(sent).sort()).toEqual(['body', 'recipient', 'reference', 'requestId', 'path'].sort())
  expect(sent).toMatchObject({ path: git, body: 'Prüffrage', recipient: 'agent:umsetzung' })
  expect(api.workContexts.read).not.toHaveBeenCalled()
})

it('schmal: schließt Prüfchat und Schublade beim Rückweg; der Schalter öffnet wieder den bisherigen Inhalt', async () => {
  const { api } = setup()
  const { wrapper } = mountWithApp(ReviewChat, { api, attach: true })
  close = () => wrapper.unmount()
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  openBoard({ tickets: [ticket('84', { path: git as EntryPath, stage: 'verify' })] })
  const contexts = useWorkContextsStore()
  contexts.loaded = true
  contexts.contexts = [{ id, title: 'Git-Leiste' } as never]
  const view = useViewStore()
  await view.navigate({ type: 'workContext', id })
  const drawer = useDrawerStore()
  drawer.narrow = true
  const returning = useReviewReturnStore()
  returning.open(id, git, 0)
  await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: git }))
  const store = useReviewChatStore()
  store.open(git)
  store.drafts.set(git, { body: 'Prüffrage', recipient: '' })
  expect(drawer.rightDrawerVisible).toBe(true)
  await returning.back()
  expect(drawer.rightDrawerVisible).toBe(false)
  expect(store.selected).toBeUndefined()
  drawer.toggleRight()
  expect(drawer.rightDrawerVisible).toBe(true)
  expect(store.selected).toBeUndefined()
  expect(store.drafts.get(git)?.body).toBe('Prüffrage')
})
