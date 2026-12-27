import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { environment, viewFor } from './EnvironmentView.testutil'

vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

/** Die Umgebung, wie `App.vue` sie lädt; die Leiste merkt sich ihren Stand je Ordner. */
async function viewInRepo() {
  const shown = await view()
  shown.api.gitBar.workingState.mockResolvedValue({ ok: false, reason: 'no-repo' })
  shown.api.gitBar.stashes.mockResolvedValue({ ok: true, stashes: [] })
  shown.api.gitBar.branches.mockResolvedValue({ ok: true, local: [], remote: [], defaultRemote: null })
  shown.api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
  useEnvironmentStore().environment = environment
  shown.api.emit('git.branch', 'main')
  shown.api.emit('git.checkout', { changes: 1, conflicts: 0, ahead: null, behind: null, operation: null })
  await flushPromises()
  return shown
}

describe('EnvironmentView: Git-Leiste (git/06)', () => {
  it('Branch und Zustand in der Statusleiste sind ein Knopf, der die Leiste öffnet und schließt', async () => {
    const { wrapper, api } = await viewInRepo()
    const toggle = wrapper.get('.statusbar .git-toggle')
    // Der Pfad bleibt das erste Element der Statusleiste, der Branch behält Text und Titel.
    expect(wrapper.get('.statusbar span').text()).toBe('/projekte/demo')
    expect(toggle.get('.branch').text()).toBe('main')
    expect(toggle.get('.branch').attributes('title')).toBe('Branch: main')
    expect(toggle.get('.checkout').text()).toBe('1 Änderung')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('title')).toMatch(/^Git-Leiste \((Cmd|Ctrl)\+Shift\+G\)$/)
    expect(wrapper.find('#environment-git-bar').exists()).toBe(false)

    await toggle.trigger('click')
    await flushPromises()
    expect(api.settings.set).toHaveBeenCalledWith({
      key: 'gitBar',
      value: { [environment.path]: { open: true, width: null, firstParent: false, collapsed: [] } }
    })
    expect(wrapper.get('.statusbar .git-toggle').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.environment').classes()).toContain('right-open')
    expect(toggle.attributes('aria-controls')).toBe('environment-right-sidebar')
    const right = wrapper.get('#environment-right-sidebar')
    expect(right.get('#environment-git-bar').element.tagName).toBe('SECTION')
    expect(right.findAll('[role=separator][aria-controls="environment-right-sidebar"]')).toHaveLength(1)
    expect(right.find('.git-bar .resizer').exists()).toBe(false)
    expect(wrapper.find('.environment > .git-bar').exists()).toBe(false)
    expect(wrapper.find('#environment-git-bar').exists()).toBe(true)
    expect(api.gitBar.workingState).toHaveBeenCalled()

    await wrapper.get('.statusbar .git-toggle').trigger('click')
    expect(useDrawerStore().rightExpanded).toBe(false)
    expect(wrapper.find('#environment-git-bar').exists()).toBe(false)
  })

  it('⌘⇧G bzw. Strg+Umschalt+G aus dem Menü schaltet die Leiste um', async () => {
    const { wrapper, api } = await viewInRepo()
    api.emit('app.commandRequested', 'git-bar-toggle')
    await flushPromises()
    expect(wrapper.find('#environment-git-bar').exists()).toBe(true)
    api.emit('app.commandRequested', 'git-bar-toggle')
    await flushPromises()
    expect(wrapper.find('#environment-git-bar').exists()).toBe(false)
  })

  it('ohne Repo gibt es keinen Knopf', async () => {
    const { wrapper } = await view()
    expect(wrapper.find('.statusbar .git-toggle').exists()).toBe(false)
  })
})

it('Git nutzt die schmale rechte Schublade und kehrt per Escape zum normalen Inhalt zurück', async () => {
  const { wrapper } = await viewInRepo()
  const drawer = useDrawerStore()
  drawer.narrow = true
  await wrapper.get('.git-toggle').trigger('click')
  expect(drawer.rightDrawerVisible).toBe(true)
  expect(wrapper.find('.right-sidebar .git-bar').exists()).toBe(true)
  await flushPromises()
  expect(document.activeElement).toBe(wrapper.get('.git-head .close').element)
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await flushPromises()
  expect(drawer.rightDrawerVisible).toBe(false)
  expect(wrapper.find('.git-bar').exists()).toBe(false)
})
