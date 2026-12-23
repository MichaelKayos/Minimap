import { describe, expect, it, vi } from 'vitest'
import { useSetupPlan, type SetupPlanServices } from '@src/renderer/src/composables/use-setup-plan'
import type { SetupPlan } from '@src/shared/setup/model'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const ready = (root: string, rootLocked = false) =>
  ({ kind: 'ready', root, rootLocked, items: [{ path: root + '/a.md' }] }) as unknown as SetupPlan

function setup(options: { busy?: boolean } = {}) {
  const timers: { run: () => void; ms: number; cancelled: boolean }[] = []
  const services = {
    plan: vi.fn(async (input: { root?: string }) => ready(input.root ?? '.scratch')),
    setTimer: vi.fn((run: () => void, ms: number) => {
      const timer = { run, ms, cancelled: false }
      timers.push(timer)
      return () => void (timer.cancelled = true)
    }),
    busy: vi.fn(() => options.busy ?? false)
  } satisfies SetupPlanServices
  return { setup: useSetupPlan('de', services), services, timers }
}

describe('useSetupPlan: der Plan im Dialog „Projekt einrichten“ (infrastructure/24)', () => {
  it('lädt die Vorbelegung ins Feld und übernimmt die Liste', async () => {
    const { setup: plan, services } = setup()
    expect(plan.checking.value).toBe(true)
    await plan.load(undefined)
    expect(services.plan).toHaveBeenCalledWith({ language: 'de' })
    expect(plan.root.value).toBe('.scratch')
    expect(plan.items.value).toHaveLength(1)
    expect(plan.checking.value).toBe(false)
  })

  it('lässt einen getippten Pfad im Feld, außer der Ordner ist festgelegt', async () => {
    const { setup: plan, services } = setup()
    plan.root.value = 'tickets'
    await plan.load('tickets')
    expect(plan.root.value).toBe('tickets')
    services.plan.mockResolvedValueOnce(ready('.minimap-fest', true))
    await plan.load('anders')
    expect(plan.root.value).toBe('.minimap-fest')
    expect(plan.locked.value).toBe(true)
  })

  it('prüft erst 250 ms nach dem letzten Tastendruck und bricht den vorigen Timer ab', () => {
    const { setup: plan, services, timers } = setup()
    plan.input('a')
    plan.input('ab')
    expect(plan.root.value).toBe('ab')
    expect(plan.checking.value).toBe(true)
    expect(timers.map(({ ms, cancelled }) => [ms, cancelled])).toEqual([
      [250, true],
      [250, false]
    ])
    expect(services.plan).not.toHaveBeenCalled()
    timers[1]!.run()
    expect(services.plan).toHaveBeenCalledWith({ root: 'ab', language: 'de' })
    plan.dispose()
    expect(timers[1]!.cancelled).toBe(true)
  })

  it('zählt nur die letzte Antwort', async () => {
    const { setup: plan, services } = setup()
    const first = deferred<SetupPlan>()
    services.plan.mockReturnValueOnce(first.promise)
    const slow = plan.load('alt')
    await plan.load('neu')
    first.resolve(ready('alt'))
    await slow
    expect(plan.root.value).toBe('')
    expect(plan.plan.value).toEqual(ready('neu'))
    expect(plan.checking.value).toBe(false)
  })

  it('merkt sich ein Scheitern und behält die letzte Liste', async () => {
    const { setup: plan, services } = setup()
    await plan.load(undefined)
    services.plan.mockRejectedValueOnce(new Error('weg'))
    await plan.load('x')
    expect(plan.loadFailed.value).toBe(true)
    expect(plan.items.value).toHaveLength(1)
    expect(plan.checking.value).toBe(false)
  })

  it('plant mit einer anderen Sprache sofort neu, aber nicht, solange eingerichtet wird', async () => {
    const { setup: plan, services, timers } = setup()
    await plan.load(undefined)
    plan.input('tickets')
    plan.chooseLanguage('en')
    expect(timers[0]!.cancelled).toBe(true)
    expect(services.plan).toHaveBeenLastCalledWith({ root: 'tickets', language: 'en' })
    expect(plan.language.value).toBe('en')
    const busy = setup({ busy: true })
    busy.setup.chooseLanguage('en')
    expect(busy.setup.language.value).toBe('de')
    expect(busy.services.plan).not.toHaveBeenCalled()
  })

  it('plant mit dem Haken für den Standard-Skill neu, aber nicht, solange eingerichtet wird (setup-onboarding/07)', async () => {
    const { setup: plan, services } = setup()
    await plan.load(undefined)
    expect(plan.ticketsSkill.value).toBe(false)
    plan.chooseTicketsSkill(true)
    await vi.waitFor(() =>
      expect(services.plan).toHaveBeenLastCalledWith({ root: '.scratch', language: 'de', ticketsSkill: true })
    )
    plan.chooseTicketsSkill(true)
    expect(services.plan).toHaveBeenCalledTimes(2)
    const busy = setup({ busy: true })
    busy.setup.chooseTicketsSkill(true)
    expect(busy.setup.ticketsSkill.value).toBe(false)
    expect(busy.services.plan).not.toHaveBeenCalled()
  })
})
