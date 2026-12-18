import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { de } from '@src/shared/i18n/de'
import { ask, addOutput, fail, finish, reach, startBuild, type Build } from '@src/renderer/src/sessions/start-steps'
import { terminalFontReady } from '@src/renderer/src/composables/use-terminal-font'
import StartSteps from '@src/renderer/src/components/sessions/StartSteps.vue'
import { questionMarkOpens } from '@src/renderer/src/util/typing-target'

let clock = 0
beforeEach(() => {
  clock = 10_000
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const advance = async (ms: number): Promise<void> => {
  clock += ms
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}

const mountSteps = (
  build: Build,
  props: {
    failure?: { kind: 'workspace-trust' | 'cli-failed' | 'preparation-failed' | 'setup-approval'; message: string }
    takesKeys?: boolean
  } = {}
) => mountWithApp(StartSteps, { props: { build, ...props }, attach: true })

describe('StartSteps', () => {
  it('zeigt alle Schritte von Anfang an, den ersten laufend, mit Zustand für Bildschirmleser', () => {
    const { wrapper } = mountSteps(startBuild(clock))
    const steps = wrapper.findAll('ol.steps > li')
    expect(steps.map((li) => li.get('.label').text())).toEqual([
      'Startordner wird geprüft …',
      'Session wird gestartet',
      'Session wird gesucht',
      'Terminal wird verbunden',
      'Claude Code wird geladen'
    ])
    expect(steps.map((li) => li.classes())).toEqual([['running'], ['open'], ['open'], ['open'], ['open']])
    expect(steps[0]!.get('.visually-hidden').text()).toBe('läuft:')
    expect(wrapper.get('ol').attributes('aria-label')).toBe('Aufbau der Session')
    expect(wrapper.find('.slow').exists()).toBe(false)
    wrapper.unmount()
  })

  it('folgt dem Aufbau: erledigte Schritte stehen in der Vergangenheit', async () => {
    const { wrapper } = mountSteps(startBuild(clock))
    await wrapper.setProps({ build: reach(startBuild(clock), 'found', clock) })
    const labels = wrapper.findAll('.label').map((l) => l.text())
    expect(labels.slice(0, 3)).toEqual(['Startordner geprüft', 'Session gestartet', 'Session wird gesucht …'])
    wrapper.unmount()
  })

  it('zeigt die Dauer eines Schritts erst nach einer Sekunde und zählt weiter', async () => {
    const { wrapper } = mountSteps(startBuild(clock))
    await advance(600)
    expect(wrapper.find('.duration').exists()).toBe(false)
    await advance(1_000)
    expect(wrapper.get('.duration').text()).toBe('1,6 s')
    wrapper.unmount()
  })

  it('sagt nach acht Sekunden, dass es länger dauert', async () => {
    const { wrapper } = mountSteps(startBuild(clock))
    await advance(7_000)
    expect(wrapper.find('.slow').exists()).toBe(false)
    await advance(1_500)
    expect(wrapper.get('.slow').text()).toBe(de.start.steps.slow)
    wrapper.unmount()
  })

  it('hört auf zu zählen, wenn alles fertig ist oder ein Schritt scheiterte', async () => {
    const { wrapper } = mountSteps(startBuild(clock))
    expect(vi.getTimerCount()).toBe(1)
    await wrapper.setProps({ build: finish(startBuild(clock), clock) })
    await advance(200)
    expect(vi.getTimerCount()).toBe(0)
    wrapper.unmount()

    const failed = mountSteps(fail(startBuild(clock), 'kaputt', clock))
    await advance(200)
    expect(vi.getTimerCount()).toBe(0)
    failed.wrapper.unmount()
  })

  it('räumt beim Entfernen den Zähler auf', () => {
    const { wrapper } = mountSteps(startBuild(clock))
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('zeigt Weckruf, Dienst und Getipptes', () => {
    const base = reach(
      reach(reach(reach(startBuild(clock), 'started', clock), 'found', clock), 'connecting', clock),
      'drawing',
      clock
    )
    const waking = mountSteps({ ...base, waking: true, typed: 'hallo' })
    expect(waking.wrapper.findAll('.label').at(-1)!.text()).toBe('Session wird geweckt …')
    expect(waking.wrapper.get('.typed').text()).toBe('hallo')
    expect(waking.wrapper.get('.typed').attributes('aria-label')).toBe('Schon getippt')
    const service = mountSteps({ ...base, service: true })
    expect(service.wrapper.findAll('.label').at(-1)!.text()).toBe('Hintergrund-Dienst startet …')
    expect(service.wrapper.find('.typed').exists()).toBe(false)
    waking.wrapper.unmount()
    service.wrapper.unmount()
  })

  describe('gescheiterter Schritt', () => {
    const failedBuild = (): Build => fail(startBuild(clock), 'Die Session ließ sich nicht starten.', clock)

    it('zeigt die Meldung und „Erneut versuchen“ als Hauptknopf, und meldet den Klick', async () => {
      const { wrapper } = mountSteps(failedBuild(), { failure: { kind: 'cli-failed', message: 'x' } })
      expect(wrapper.get('.failure .reason').text()).toBe('Die Session ließ sich nicht starten.')
      expect(wrapper.find('#confirm-title').exists()).toBe(false)
      const buttons = wrapper.findAll('.failure button')
      expect(buttons.map((b) => b.text())).toEqual(['Erneut versuchen'])
      expect(buttons[0]!.classes()).toContain('primary')
      await buttons[0]!.trigger('click')
      expect(wrapper.emitted('retry')).toHaveLength(1)
      wrapper.unmount()
    })

    it('bietet „In Minimap bestätigen“, wenn Claude Code im Terminal fragen muss', async () => {
      const { wrapper } = mountSteps(failedBuild(), { failure: { kind: 'workspace-trust', message: 'x' } })
      expect(wrapper.get('#confirm-title').text()).toBe('In Minimap bestätigen')
      const [confirm, retry] = wrapper.findAll('.failure button')
      expect(confirm!.text()).toBe('In Minimap bestätigen')
      expect(confirm!.classes()).toContain('primary')
      expect(retry!.classes()).not.toContain('primary')
      await confirm!.trigger('click')
      expect(wrapper.emitted('confirm')).toHaveLength(1)
      wrapper.unmount()
    })

    it('bietet es nicht ohne Fehlerart', () => {
      const { wrapper } = mountSteps(failedBuild())
      expect(wrapper.find('#confirm-title').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('Tastatur und Maus', () => {
    it('nimmt mit `takesKeys` vor dem ersten Bild die Tastatur und leitet Tasten an die Fläche weiter', async () => {
      const { wrapper } = mountSteps(startBuild(clock), { takesKeys: true })
      const root = wrapper.get('.start-steps')
      expect(document.activeElement).toBe(root.element)
      await root.trigger('keydown', { key: 'a' })
      expect(wrapper.emitted('key')).toHaveLength(1)
      wrapper.unmount()
    })

    it('`?` bleibt ein Zeichen für den Vorab-Puffer: Die Fläche gilt als Tipp-Ziel (hotkeys-anzeigen)', () => {
      const { wrapper } = mountSteps(startBuild(clock), { takesKeys: true })
      expect(questionMarkOpens(wrapper.get('.start-steps').element)).toBe(false)
      wrapper.unmount()
    })

    it('nimmt sonst die Tastatur nicht und meldet Tasten aus Kindern nicht', async () => {
      const { wrapper } = mountSteps(fail(startBuild(clock), 'x', clock))
      expect(document.activeElement).not.toBe(wrapper.get('.start-steps').element)
      await wrapper.get('.failure button').trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('key')).toBeUndefined()
      wrapper.unmount()
    })

    it('ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3), Knöpfe nehmen ihn an', async () => {
      const { wrapper } = mountSteps(fail(startBuild(clock), 'x', clock), { takesKeys: true })
      const onSteps = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      wrapper.get('.steps li').element.dispatchEvent(onSteps)
      expect(onSteps.defaultPrevented).toBe(true)
      const onButton = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      wrapper.get('.failure button').element.dispatchEvent(onButton)
      expect(onButton.defaultPrevented).toBe(false)
      wrapper.unmount()
    })
  })

  it('bleibt unsichtbar, bis die Schrift der Terminals da ist', async () => {
    terminalFontReady.value = false
    const { wrapper } = mountSteps(startBuild(clock))
    expect(wrapper.get('.start-steps').attributes('style')).toContain('visibility: hidden')
    terminalFontReady.value = true
    await nextTick()
    expect(wrapper.get('.start-steps').attributes('style')).not.toContain('visibility')
    wrapper.unmount()
  })

  it('zeigt auf Englisch die englischen Schritte und Sekunden mit Punkt', async () => {
    const { wrapper } = mountWithApp(StartSteps, { props: { build: startBuild(clock) }, language: 'en' })
    expect(wrapper.get('.label').text()).toBe('Checking start folder …')
    await advance(1_600)
    expect(wrapper.get('.duration').text()).toBe('1.6 s')
    wrapper.unmount()
  })
})

describe('StartSteps: Vorbereitung eines neuen Worktrees (worktree-management/06)', () => {
  const preparing = () =>
    addOutput(
      reach(startBuild(clock, { worktree: { kind: 'new', prepares: true } }), 'setup', clock),
      '> npm ci\nadded 3\n'
    )

  it('die Ausgabe der Vorbereitung lässt sich aufklappen', async () => {
    const { wrapper } = mountSteps(preparing())
    const toggle = wrapper.get('.output-toggle')
    expect(toggle.text()).toBe('Ausgabe')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.step-output').exists()).toBe(false)
    await toggle.trigger('click')
    expect(wrapper.get('.step-output').text()).toBe('> npm ci\nadded 3')
    wrapper.unmount()
  })

  it('gescheitert: „Abbrechen“ und „Trotzdem starten“, die Ausgabe aufgeklappt', async () => {
    const failure = { kind: 'preparation-failed', message: '„npm ci“ endete mit Code 1.' } as const
    const { wrapper } = mountSteps(fail(preparing(), failure.message, clock), { failure })
    await nextTick()
    expect(wrapper.get('.failed .label').text()).toContain('Worktree konnte nicht vorbereitet werden')
    expect(wrapper.find('.step-output').exists()).toBe(true)
    const [cancel, anyway] = wrapper.findAll('.failure button')
    expect(cancel!.text()).toBe('Abbrechen')
    expect(anyway!.text()).toBe('Trotzdem starten')
    expect(anyway!.classes()).toContain('primary')
    expect(wrapper.text()).not.toContain('Erneut versuchen')
    await anyway!.trigger('click')
    await cancel!.trigger('click')
    expect(wrapper.emitted('anyway')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.unmount()
  })

  it('vor nicht zugelassenen Befehlen: die Befehle, „Abbrechen“ (worktree-management/19), „Ohne Vorbereitung starten“ und „Ausführen“ (Q34)', async () => {
    const failure = { kind: 'setup-approval', message: 'npm ci\nnpm run gen' } as const
    const { wrapper } = mountSteps(ask(preparing(), ['npm ci', 'npm run gen'], clock), { failure })
    await nextTick()
    expect(wrapper.get('.asking .label').text()).toContain('Befehle der Vorbereitung ausführen?')
    expect(wrapper.get('.asking .visually-hidden').text()).toBe('wartet auf dich:')
    expect(wrapper.get('.approval .commands').text()).toBe('npm ci\nnpm run gen')
    const [, without, run] = wrapper.findAll('.approval button')
    expect(without!.text()).toBe('Ohne Vorbereitung starten')
    expect(run!.text()).toBe('Ausführen')
    expect(run!.classes()).toContain('primary')
    expect(wrapper.find('.failure').exists()).toBe(false)
    await run!.trigger('click')
    await without!.trigger('click')
    expect(wrapper.emitted('run')).toHaveLength(1)
    expect(wrapper.emitted('anyway')).toHaveLength(1)
    wrapper.unmount()
  })
})
