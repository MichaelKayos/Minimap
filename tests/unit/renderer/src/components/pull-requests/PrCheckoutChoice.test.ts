/** Die Auswahl der Arbeitskopie am Formular: Sie bietet keinen Branch an, für den nichts entstehen kann (E298). */
import { deferred } from '@tests/support/deferred'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import PrComposer from '@src/renderer/src/components/pull-requests/PrComposer.vue'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { usePrDraftsStore } from '@src/renderer/src/stores/pr-drafts'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { contract } from '@src/shared/contract'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { Language } from '@src/shared/i18n'
import type { PrDamage } from '@src/shared/pull-requests'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const contextId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const file = '.minimap/pull-requests/pr-alt.md'
const damage: PrDamage = { kind: 'not-valid', field: 'stage', file }
const snapshot = { items: [], revision: 1, syncedAt: null, invalid: 1, login: null }
const local = ['main', 'feature/csv', 'frei'].map((name) => ({
  ...{ name, current: name === 'main', upstream: null, ahead: 0, behind: 0, time: 1, worktree: null }
}))

let api: FakeApi
beforeEach(() => {
  api = createFakeApi()
  api.answer(contract.native.composerDraft, ({ change }) => ({ value: change?.draft ?? null }))
  api.answer(contract.gitBar.branches, () => ({ ok: true, local, remote: [], defaultRemote: 'main' }))
  const folders = ['/csv', '/frei']
  const link = { contextId, checkoutId: contextId, title: 'CSV', state: 'active', created: 1, here: false } as const
  api.answer(contract.workContexts.assignments, () => ({
    value: folders.map((path) => ({ ...link, path, status: 'present' as const }))
  }))
  const context = { id: contextId, projectId: contextId, title: 'CSV', entries: [], conflicts: [] }
  api.answer(contract.workContexts.read, () => ({ value: { ...context, revision: 1, created: 1, updated: 1 } }))
  api.answer(contract.native.folders, () => ({ value: folders.map((path) => ({ path, key: path, busy: false })) }))
  api.answer(pullRequests.create, () => ({ reason: 'damaged', damage }))
})

async function form(lockedBranches?: string[], language: Language = 'de') {
  const mounted = mountWithApp(PrComposer, { api, language, props: { contextId } })
  useWorktreesStore().worktrees = [
    { path: '/csv', branch: 'feature/csv' },
    { path: '/frei', branch: 'frei' }
  ] as never
  api.answer(pullRequests.list, () => ({ value: { ...snapshot, ...(lockedBranches && { lockedBranches }) } }))
  await usePullRequestsStore().load()
  await flushPromises()
  return mounted.wrapper
}

it('bietet den Branch einer beschädigten Akte nicht als Arbeitskopie an, nach der Reparatur wieder', async () => {
  const wrapper = await form(['feature/csv'])
  const choices = () => wrapper.findAll('select').map((one) => one.findAll('option').map((o) => o.element.value))
  expect(choices()).toContainEqual(['', 'frei'])
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  await usePullRequestsStore().load()
  await flushPromises()
  expect(choices()).toContainEqual(['', 'feature/csv', 'frei'])
})

it.each<[string, Language, branch: string, text: string]>([
  ['mit vorhandenem Branch', 'de', 'feature/csv', 'beschädigter Datensatz'],
  ['ohne vorhandenen Branch', 'de', 'feature/neu', 'beschädigter Datensatz'],
  ['auf Englisch', 'en', 'feature/csv', 'damaged record']
])('nennt am Formular Datei und Grund und behält die Eingaben: %s', async (_, language, branch, text) => {
  const wrapper = await form(undefined, language)
  const draft = usePrDraftsStore().get(`new:${contextId}`)
  Object.assign(draft, {
    prompt: 'CSV bauen',
    title: 'CSV',
    branch,
    base: 'main',
    description: 'Text',
    tickets: 'a.md'
  })
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.composerDraft).toHaveBeenCalledWith({
    composer: 'new:' + contextId,
    change: expect.objectContaining({ draft: expect.objectContaining({ text: 'CSV bauen' }) })
  })
  expect(requestClient(api).create).toHaveBeenCalledWith(expect.objectContaining({ branch, title: 'CSV' }))
  expect(wrapper.get('[role=alert]').text()).toContain(`${text}, ${file} (`)
  expect(draft).toMatchObject({ prompt: 'CSV bauen', title: 'CSV', branch, base: 'main' })
  expect(draft).toMatchObject({ description: 'Text', tickets: 'a.md' })
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('CSV bauen')
})

it.each<[Language, string]>([
  ['de', 'Versand unklar'],
  ['en', 'Delivery uncertain']
])('blockiert denselben Auftrag bei unklarem Versand, lässt Bearbeiten zu (%s)', async (language, warning) => {
  const wrapper = await form(undefined, language)
  const store = usePrDraftsStore()
  const submit = vi.spyOn(store, 'submit').mockResolvedValue(undefined)
  const draft = store.get('new:' + contextId)
  Object.assign(draft, { prompt: 'CSV bauen', unclearPrompt: ' CSV bauen ', error: 'dispatchUnclear' })
  await flushPromises()
  const send = () => wrapper.get('button[type="submit"]').attributes('disabled')
  const input = wrapper.get('textarea')
  expect(input.attributes('disabled')).toBeUndefined()
  expect(wrapper.get('[role=alert]').text()).toContain(warning)
  expect(send()).toBeDefined()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(submit).not.toHaveBeenCalled()
  await input.setValue('CSV prüfen')
  expect(send()).toBeUndefined()
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
  await input.setValue('CSV bauen\n')
  expect(send()).toBeDefined()
  expect(wrapper.get('[role=alert]').text()).toContain(warning)
})

it.each<[Language, string, string]>([
  ['de', 'draftConflict', 'andere Fassung'],
  ['en', 'draftConflict', 'another version'],
  ['de', 'alreadySent', 'bereits gesendet'],
  ['en', 'alreadySent', 'already been sent']
])('nennt am Formular den konkreten Grund (%s, %s)', async (language, error, text) => {
  const wrapper = await form(undefined, language)
  Object.assign(usePrDraftsStore().get('new:' + contextId), { prompt: 'CSV bauen', error })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text().toLowerCase()).toContain(text.toLowerCase())
})

it.each<[Language, string]>([
  ['de', 'Prüfe ihn vor dem erneuten Senden'],
  ['en', 'Review it before sending again']
])('zeigt beim frühen Klick den ergänzten Text zur Prüfung (%s)', async (language, hint) => {
  const gate = deferred<void>()
  const saved = { text: 'Erster Teil', revision: 'A', quote: '', items: [], references: [] }
  api.answer(contract.native.composerDraft, async ({ change }) => {
    await gate.promise
    return { value: change?.draft ?? saved }
  })
  const wrapper = await form(undefined, language)
  const draft = usePrDraftsStore().get('new:' + contextId)
  Object.assign(draft, { prompt: 'Zweiter Teil', title: 'CSV', branch: 'feature/neu', base: 'main' })
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(draft.busy).toBe(true)
  gate.resolve()
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain(hint)
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Erster Teil\n\nZweiter Teil')
  expect(requestClient(api).create).not.toHaveBeenCalled()
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
})
