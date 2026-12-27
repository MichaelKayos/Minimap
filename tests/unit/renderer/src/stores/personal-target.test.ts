import { pullRequests } from '@src/shared/contract/pull-requests'
import { mount } from '@vue/test-utils'
import PersonalWorkContext from '@src/renderer/src/components/work-contexts/PersonalWorkContext.vue'
import { useCheckoutSelectionStore } from '@src/renderer/src/stores/checkout-selection'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useFakeApi } from '../../../api-module'
import { createFakeApi, type FakeApi } from '../../../fake-api'
import { useStartTargetsStore } from '@src/renderer/src/stores/start-targets'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { usePersonalTargetStore } from '@src/renderer/src/stores/personal-target'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { messages } from '@src/shared/i18n/current'
import type { PersonalTarget } from '@src/shared/pull-requests'

const openWorkContext = vi.hoisted(() => vi.fn())
vi.mock('@src/renderer/src/composables/use-sidebar-actions', () => ({ useSidebarActions: () => ({ openWorkContext }) }))

const root = '/umgebung'
const path = '/kopie'
const contextId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const target: PersonalTarget = {
  username: 'me',
  sync: 'current',
  pr: {
    id: 'local',
    title: 'Privat',
    description: '',
    contextId,
    branch: 'workspaces/me',
    base: 'main',
    worktree: path,
    platform: null,
    assignees: [],
    stage: 'ideation',
    local: true,
    closed: false,
    merged: false,
    blockers: [],
    tickets: [],
    notes: [],
    favorite: false,
    approval: null
  }
}
let api: FakeApi
beforeEach(() => {
  api = useFakeApi(createFakeApi({ host: { id: 'linux' } }))
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { path: root, name: 'umgebung' }
})
describe('Persönliche Arbeitskopie', () => {
  it('öffnet über den persönlichen Eintrag genau die zugehörige Arbeitskopie und den Arbeitsstand', async () => {
    api.answer(pullRequests.personal, () => ({ value: target }))
    const store = usePersonalTargetStore()
    await store.refresh()
    const choose = vi.spyOn(useCheckoutSelectionStore(), 'choose')
    const wrapper = mount(PersonalWorkContext)
    await wrapper.get('button.personal').trigger('click')
    expect(choose).toHaveBeenCalledWith(path)
    expect(openWorkContext).toHaveBeenCalledWith(contextId)
    wrapper.unmount()
  })
  it('bündelt gleichzeitige Anfragen und prüft vor einem neuen Start erneut', async () => {
    const query = vi.fn(() => ({ value: target }))
    api.answer(pullRequests.personal, query)
    const store = usePersonalTargetStore()
    await Promise.all([store.refresh(), store.refresh()])
    expect(query).toHaveBeenCalledTimes(1)
    expect(await store.destination()).toMatchObject({ path, contextId })
    expect(query).toHaveBeenCalledTimes(2)
  })
  it('bewahrt explizite Ziele ohne neue Abfrage', async () => {
    const query = vi.fn(() => ({ value: target }))
    api.answer(pullRequests.personal, query)
    const store = usePersonalTargetStore()
    expect(await store.destination('/wahl')).toMatchObject({ path: '/wahl' })
    expect(query).not.toHaveBeenCalled()
  })
  it('blockiert bei einem Fehler, erhält aber das Verhalten ohne Git', async () => {
    const store = usePersonalTargetStore()
    api.answer(pullRequests.personal, () => ({ reason: 'busy' }))
    expect(await store.destination()).toBeNull()
    api.answer(pullRequests.personal, () => ({ reason: 'unsupported' }))
    expect(await store.destination()).toBeUndefined()
  })
  it('fragt bei eigener Arbeit und startet nach Abbruch nicht in main', async () => {
    api.answer(pullRequests.personal, () => ({ value: { ...target, sync: 'diverged' } }))
    const store = usePersonalTargetStore()
    const ask = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    expect(await store.destination()).toBeNull()
    expect(await store.destination()).toMatchObject({ path, contextId })
    expect(ask).toHaveBeenCalledTimes(2)
  })
  it('beachtet den gewählten parallelen PR auch im persönlichen Arbeitsstand', async () => {
    api.answer(pullRequests.personal, () => ({ value: target }))
    const store = usePersonalTargetStore()
    await store.refresh()
    const other = { ...target.pr, id: 'andere', worktree: '/parallel' }
    usePullRequestsStore().snapshot = {
      items: [target.pr, other],
      invalid: 0,
      syncedAt: null,
      revision: 1,
      login: null
    }
    useStartTargetsStore().selected.set(contextId, other.id)
    expect(await store.destination(undefined, contextId)).toEqual({ contextId, path: other.worktree, prId: other.id })
    expect(await store.destination(other.worktree, contextId)).toEqual({
      contextId,
      path: other.worktree,
      prId: other.id
    })
    useStartTargetsStore().selected.delete(contextId)
    expect(await store.destination(undefined, contextId)).toMatchObject({ contextId, path })
  })
  it('verknüpft die neue Session nur mit einem weiterhin passenden PR', async () => {
    const contexts = useWorkContextSessionsStore()
    vi.spyOn(contexts, 'choose').mockResolvedValue(true)
    vi.spyOn(contexts, 'blocks').mockReturnValue(false)
    const prs = usePullRequestsStore()
    vi.spyOn(prs, 'load').mockResolvedValue(undefined)
    const change = vi.spyOn(prs, 'change').mockResolvedValue(true)
    prs.snapshot = { items: [target.pr], invalid: 0, syncedAt: null, revision: 1, login: null }
    const store = usePersonalTargetStore()
    const destination = { contextId, path, prId: target.pr.id }
    expect(await store.attach('s', destination)).toBe(true)
    expect(change).toHaveBeenCalledWith({ kind: 'link-session', id: target.pr.id, session: 's' })
    expect(await store.attach('s', { ...destination, path: root })).toBe(false)
    expect(change).toHaveBeenCalledTimes(1)
  })
  it('übergibt die Kopie an Shell und Terminal und respektiert einen inzwischen abgebrochenen Start', async () => {
    api.answer(pullRequests.personal, () => ({ value: target }))
    const store = usePersonalTargetStore()
    const start = vi.fn()
    store.shell(start)
    await vi.waitFor(() => expect(start).toHaveBeenCalledWith({ worktree: path }))
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'worktree-cancelled', message: 'Abbruch' }
    })
    await store.startTerminal({ requestId: 1 }, () => true)
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.objectContaining({ worktree: { kind: 'existing', path } }) })
    )
    expect(await store.startTerminal({ requestId: 2 }, () => false)).toMatchObject({ ok: false })
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
  })
  it('nennt beim Start im Terminal den Grund einer Ablehnung; „abgebrochen“ heißt nur ein Abbruch (native-pull-requests/26)', async () => {
    const store = usePersonalTargetStore()
    const words = messages().workContexts.personal
    const start = () => store.startTerminal({ requestId: 1 }, () => true)
    for (const reason of ['unsafe-config', 'missing', 'conflict', 'blocked'] as const) {
      api.answer(pullRequests.personal, () => ({ reason }))
      expect(await start()).toEqual({
        ok: false,
        failure: { kind: 'checkout-unavailable', message: words.problems[reason] }
      })
      expect(store.problem).toBe(words.problems[reason])
    }
    api.answer(pullRequests.personal, () => ({ reason: 'offline' }))
    expect(await start()).toMatchObject({ failure: { kind: 'checkout-unavailable', message: words.unavailable } })
    api.answer(pullRequests.personal, () => ({ value: { ...target, sync: 'busy' } }))
    expect(await start()).toMatchObject({ failure: { kind: 'checkout-unavailable', message: words.busy } })
    api.answer(pullRequests.personal, () => ({ value: { ...target, sync: 'diverged' } }))
    vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(false)
    expect(await start()).toMatchObject({ failure: { kind: 'worktree-cancelled' } })
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
  it('verweigert fehlende oder belegte Kopien und verwirft veraltete Antworten', async () => {
    const store = usePersonalTargetStore()
    api.answer(pullRequests.personal, () => ({ value: { ...target, sync: 'busy' } }))
    expect(await store.destination()).toBeNull()
    api.answer(pullRequests.personal, () => ({ value: { ...target, pr: { ...target.pr, worktree: null } } }))
    expect(await store.destination()).toBeNull()
    expect(store.failed).toBe(true)
    const previous = store.refresh()
    useEnvironmentStore().environment = { path: '/neu', name: 'neu' }
    expect(await previous).toBeNull()
    expect(store.failed).toBe(false)
    expect(store.current).toBeUndefined()
  })
  it('ruft abgeschaltete Erweiterungen nicht auf', async () => {
    const query = vi.fn(() => ({ value: target }))
    api.answer(pullRequests.personal, query)
    useSettingsStore().values.pluginSwitches = { 'pull-requests': 'off' }
    expect(await usePersonalTargetStore().destination()).toBeUndefined()
    expect(query).not.toHaveBeenCalled()
  })
})
