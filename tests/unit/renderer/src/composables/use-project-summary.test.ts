import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useProjectSummary } from '@src/renderer/src/composables/use-project-summary'
import { useProjectVisit } from '@src/renderer/src/composables/use-project-visit'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useGitBranchStore } from '@src/renderer/src/stores/git-branch'
import { session } from '../../../builders'
import { fakeApi } from '../../../api-module'

beforeEach(() => {
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'a', path: '/a' }
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function openDashboard() {
  return mount(
    defineComponent({
      setup() {
        useProjectVisit(() => '/a')
        return { project: useProjectSummary() }
      },
      render: () => null
    })
  )
}

it('zeigt wartende Sessions zuerst und lässt einen unbekannten Status offen, auch ohne Git', async () => {
  const api = fakeApi()
  api.gitBar.workingState.mockResolvedValue({ ok: false, reason: 'git' })
  api.gitBar.history.mockResolvedValue({ ok: false, reason: 'git' })
  const view = openDashboard()
  const { project } = view.vm
  expect(project.sessions).toBeUndefined()
  useSessionsStore().sessions = [
    session({ id: 's' }),
    session({ id: 'r', status: 'running' }),
    session({ id: 'w', status: 'needs-you' })
  ]
  await flushPromises()
  expect(project.sessions?.map((row) => row.status)).toEqual(['needs-you', 'running', undefined])
  expect(project.changes).toBeUndefined()
  expect(project.commits).toBeUndefined()
  view.unmount()
})

it('liest Git nur im aktiven Dashboard und aktualisiert nach Rückkehr', async () => {
  const api = fakeApi()
  api.gitBar.workingState.mockResolvedValue({ ok: true, head: null, branch: 'main', upstream: null, changes: [] })
  api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
  vi.mocked(document.hasFocus).mockReturnValue(false)
  const view = openDashboard()
  expect(api.gitBar.workingState).not.toHaveBeenCalled()
  vi.mocked(document.hasFocus).mockReturnValue(true)
  window.dispatchEvent(new Event('focus'))
  await flushPromises()
  expect(view.vm.project.branch).toBe('main')
  expect(view.vm.project.changes).toEqual([])
  expect(view.vm.project.commits).toEqual([])
  window.dispatchEvent(new Event('blur'))
  useGitBranchStore().branch = 'neu'
  await flushPromises()
  view.unmount()
  window.dispatchEvent(new Event('focus'))
  expect(api.gitBar.history).toHaveBeenCalledTimes(1)
})

it('merkt Verlassen und Alles gesehen je Projekt, kurze Fokuswechsel zählen nicht', () => {
  const api = fakeApi()
  vi.mocked(document.hasFocus).mockReturnValue(false)
  vi.useFakeTimers()
  vi.setSystemTime(1000)
  const view = openDashboard()
  const { project } = view.vm
  const settings = useSettingsStore()
  expect(project.since).toBeUndefined()
  project.markSeen()
  expect(project.since).toBe(1000)
  useSessionsStore().sessions = [session({ lastActivity: 1100 })]
  expect(project.recentSessions).toHaveLength(1)
  vi.setSystemTime(2000)
  window.dispatchEvent(new Event('blur'))
  vi.setSystemTime(3000)
  window.dispatchEvent(new Event('focus'))
  expect(project.since).toBe(1000)
  window.dispatchEvent(new Event('blur'))
  vi.setSystemTime(303000)
  window.dispatchEvent(new Event('focus'))
  expect(project.since).toBe(3000)
  expect(project.recentSessions).toEqual([])
  window.dispatchEvent(new Event('beforeunload'))
  expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'projectVisits', value: { '/a': 303000 } })
  view.unmount()
  const previous = settings.values
  setActivePinia(createPinia())
  useSettingsStore().values = previous
  const reopened = openDashboard()
  useEnvironmentStore().environment = { name: 'a', path: '/a' }
  expect(reopened.vm.project.since).toBe(303000)
  useEnvironmentStore().environment = { name: 'b', path: '/b' }
  expect(reopened.vm.project.since).toBeUndefined()
  reopened.unmount()
})
