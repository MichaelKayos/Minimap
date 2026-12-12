import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { ask, reach, startBuild, type Build } from '@src/renderer/src/sessions/start-steps'
import { cancelled, cancelling } from '@src/renderer/src/sessions/start-cancel'
import StartSteps from '@src/renderer/src/components/sessions/StartSteps.vue'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import type { Failure } from '@src/shared/failure'

/** Anlegen, Kopieren und Vorbereiten abbrechen; die Rückfrage nennt ihre Quelle (worktree-management/19). */
afterEach(() => vi.restoreAllMocks())

const mountSteps = (build: Build, failure?: Failure) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mountWithApp(StartSteps, { props: { build, failure }, attach: true, pinia })
}
const build = startBuild(0, { worktree: { kind: 'new', prepares: true } })

describe('StartSteps: Abbrechen', () => {
  it.each([
    ['worktree', build],
    ['copying', reach(build, 'copying', 1)],
    ['setup', reach(build, 'setup', 2)]
  ] as const)('am laufenden Schritt %s steht „Abbrechen“; der Klick bricht ab', async (_key, shown) => {
    const { wrapper } = mountSteps(shown)
    const buttons = wrapper.findAll('.running .stop-actions button, .stop-actions button')
    expect(buttons.map((button) => button.text())).toEqual(['Abbrechen'])
    const cancelStart = vi.spyOn(useNewSessionStore(), 'cancelStart').mockReturnValue()
    await buttons[0]!.trigger('click')
    expect(cancelStart).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('später und während des Abbruchs kein „Abbrechen“', () => {
    for (const shown of [reach(build, 'started', 3), cancelling(build)]) {
      const { wrapper } = mountSteps(shown)
      expect(wrapper.find('.stop-actions').exists()).toBe(false)
      wrapper.unmount()
    }
  })

  it('abgebrochenes Kopieren: „Kopieren abgebrochen“, dann „Abbrechen“ und „Ohne Vorbereitung starten“', async () => {
    const failure: Failure = { kind: 'preparation-cancelled', message: 'Vorbereitung abgebrochen.' }
    const { wrapper } = mountSteps(cancelled(reach(build, 'copying', 1), failure.message, 5), failure)
    expect(wrapper.get('.cancelled .label').text()).toBe('Kopieren abgebrochen')
    expect(wrapper.find('.failure').exists()).toBe(false)
    const [cancel, anyway] = wrapper.findAll('.cancelled-actions button')
    expect([cancel!.text(), anyway!.text()]).toEqual(['Abbrechen', 'Ohne Vorbereitung starten'])
    const store = useNewSessionStore()
    const cancelNewSession = vi.spyOn(store, 'cancelNewSession').mockReturnValue()
    const startAnyway = vi.spyOn(store, 'startAnyway').mockResolvedValue()
    await cancel!.trigger('click')
    await anyway!.trigger('click')
    expect(cancelNewSession).toHaveBeenCalledOnce()
    expect(startAnyway).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('abgebrochenes Anlegen: „Anlegen abgebrochen“ und „Erneut versuchen“', async () => {
    const failure: Failure = { kind: 'worktree-cancelled', message: 'weg' }
    const { wrapper } = mountSteps(cancelled(build, failure.message, 5), failure)
    expect(wrapper.get('.cancelled .label').text()).toBe('Anlegen abgebrochen')
    const buttons = wrapper.findAll('.cancelled-actions button')
    expect(buttons.map((button) => button.text())).toEqual(['Erneut versuchen'])
    const retry = vi.spyOn(useNewSessionStore(), 'retryNewSession').mockResolvedValue()
    await buttons[0]!.trigger('click')
    expect(retry).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})

describe('StartSteps: Rückfrage zur Vorbereitung (Q34)', () => {
  it('nennt über den Befehlen ihre Quelle und hat „Abbrechen“', async () => {
    const asking = {
      ...ask(build, ['npm ci'], 4),
      setupOrigins: [{ file: 'package-lock.json', command: 'npm ci' }]
    }
    const { wrapper } = mountSteps(asking, { kind: 'setup-approval', message: 'npm ci' })
    expect(wrapper.get('.approval .origin').text()).toBe('package-lock.json → npm ci')
    expect(wrapper.get('.approval .commands').text()).toBe('npm ci')
    const buttons = wrapper.findAll('.approval button')
    expect(buttons.map((button) => button.text())).toEqual(['Abbrechen', 'Ohne Vorbereitung starten', 'Ausführen'])
    await buttons[0]!.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.unmount()
  })

  it('aus .minimap/worktree.json: die Datei als Quelle', () => {
    const asking = { ...ask(build, ['make'], 4), setupOrigins: [{ file: '.minimap/worktree.json' }] }
    const { wrapper } = mountSteps(asking, { kind: 'setup-approval', message: 'make' })
    expect(wrapper.get('.approval .origin').text()).toBe('.minimap/worktree.json')
    wrapper.unmount()
  })
})
