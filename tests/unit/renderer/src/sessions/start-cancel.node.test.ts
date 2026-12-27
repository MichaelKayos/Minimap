import { describe, expect, it } from 'vitest'
import { cancellable, cancelled, cancelling } from '@src/renderer/src/sessions/start-cancel'
import {
  currentStep,
  isComplete,
  reach,
  startAnyway,
  startBuild,
  stepLine,
  stepText
} from '@src/renderer/src/sessions/start-steps'

/** Anlegen, Kopieren und Vorbereiten abbrechen (worktree-management/19). */
describe('Abbrechen im Aufbau', () => {
  const build = startBuild(0, { worktree: { kind: 'new', prepares: true } })

  it('„Abbrechen“ nur an den laufenden Schritten Anlegen, Kopieren und Vorbereiten', () => {
    const [worktree, copying, setup] = build.steps
    expect(cancellable(worktree!, build)).toBe(true)
    expect(cancellable(copying!, build)).toBe(false)
    const copyingNow = reach(build, 'copying', 10)
    expect(cancellable(copyingNow.steps[1]!, copyingNow)).toBe(true)
    const setupNow = reach(build, 'setup', 20)
    expect(cancellable(setupNow.steps[2]!, setupNow)).toBe(true)
    expect(setup!.state).toBe('open')
    const launching = reach(build, 'started', 30)
    expect(launching.steps.some((step) => cancellable(step, launching))).toBe(false)
  })

  it('nach dem Klick nicht noch einmal: Der Abbruch läuft', () => {
    expect(cancellable(cancelling(build).steps[0]!, cancelling(build))).toBe(false)
  })

  it('der laufende Schritt heißt „abgebrochen“; er ist nicht fertig, die übrigen bleiben offen', () => {
    const stopped = cancelled(cancelling(reach(build, 'copying', 10)), 'Vorbereitung abgebrochen.', 50)
    expect(currentStep(stopped)).toMatchObject({ key: 'copying', state: 'cancelled', endedAt: 50 })
    expect(stepLine(stopped)).toBe('Kopieren abgebrochen')
    expect(stepText(stopped.steps[0]!, stopped)).toBe('Worktree angelegt')
    expect(stopped.steps[2]!.state).toBe('open')
    expect(stopped.cancelling).toBeUndefined()
    expect(isComplete(stopped)).toBe(false)
    // Ein abgebrochener Aufbau geht nicht mehr weiter.
    expect(reach(stopped, 'setup', 60)).toBe(stopped)
  })

  it('„Ohne Vorbereitung starten“ danach: der abgebrochene Schritt bleibt, die Vorbereitung danach gilt als übergangen', () => {
    const stopped = cancelled(reach(build, 'copying', 10), 'abgebrochen', 50)
    const next = startAnyway(stopped, 60)
    expect(next.steps.map(({ key, state }) => [key, state])).toEqual([
      ['worktree', 'done'],
      ['copying', 'cancelled'],
      ['setup', 'declined'],
      ['folder', 'running'],
      ['started', 'open'],
      ['found', 'open'],
      ['connecting', 'open'],
      ['drawing', 'open']
    ])
    expect(next.failure).toBeUndefined()
  })

  it('abgebrochenes Anlegen: „Anlegen abgebrochen“', () => {
    expect(stepLine(cancelled(build, 'weg', 5))).toBe('Anlegen abgebrochen')
  })
})
