import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { fail, incomplete, startBuild, withGitMessage, type Build } from '@src/renderer/src/sessions/start-steps'
import StartSteps from '@src/renderer/src/components/sessions/StartSteps.vue'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'

/** Anlegen scheiterte (worktree-management/17): Git's Zeile zugeklappt, beim halben Worktree „Entfernen“ und „Erneut anlegen“. */
afterEach(() => vi.restoreAllMocks())

const mountSteps = (build: Build, failure: { kind: 'cli-failed' | 'worktree-incomplete'; message: string }) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mountWithApp(StartSteps, { props: { build, failure }, attach: true, pinia })
}

describe('StartSteps: gescheitertes Anlegen eines Worktrees', () => {
  it("Git's erste Zeile steht zugeklappt unter dem Schritt und lässt sich aufklappen", async () => {
    const message = 'Der Worktree wurde nicht angelegt: Git lehnte ab.'
    const build = withGitMessage(
      fail(startBuild(0, { worktree: { kind: 'new' } }), message, 10),
      'fatal: invalid reference: nope'
    )
    const { wrapper } = mountSteps(build, { kind: 'cli-failed', message })
    const toggle = wrapper.get('.failed .output-toggle')
    expect(toggle.text()).toBe('Meldung von Git')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.step-output').exists()).toBe(false)
    await toggle.trigger('click')
    expect(wrapper.get('.step-output').text()).toBe('fatal: invalid reference: nope')
    wrapper.unmount()
  })

  it('ohne Zeile von Git kein Knopf dafür', () => {
    const message = 'Der Worktree wurde nicht angelegt: Zeitlimit überschritten.'
    const { wrapper } = mountSteps(fail(startBuild(0, { worktree: { kind: 'new' } }), message, 10), {
      kind: 'cli-failed',
      message
    })
    expect(wrapper.find('.output-toggle').exists()).toBe(false)
    wrapper.unmount()
  })

  it('halb angelegt: „Worktree unvollständig“, der Grund, „Entfernen“ und „Erneut anlegen“, kein „Erneut versuchen“', async () => {
    const message = 'Git hat den Worktree nicht fertig angelegt.'
    const { wrapper } = mountSteps(incomplete(startBuild(0, { worktree: { kind: 'new' } }), message, 10), {
      kind: 'worktree-incomplete',
      message
    })
    expect(wrapper.get('.incomplete .label').text()).toBe('Worktree unvollständig')
    expect(wrapper.get('.incomplete-actions .reason').text()).toBe(message)
    expect(wrapper.find('.failure').exists()).toBe(false)
    const [remove, recreate] = wrapper.findAll('.incomplete-actions button')
    expect([remove!.text(), recreate!.text()]).toEqual(['Entfernen', 'Erneut anlegen'])
    expect(recreate!.classes()).toContain('primary')
    const store = useNewSessionStore()
    const removeIncomplete = vi.spyOn(store, 'removeIncomplete').mockResolvedValue()
    await remove!.trigger('click')
    await recreate!.trigger('click')
    expect(removeIncomplete.mock.calls).toEqual([[false], [true]])
    wrapper.unmount()
  })
})
