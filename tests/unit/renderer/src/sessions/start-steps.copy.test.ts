import { describe, expect, it } from 'vitest'
import {
  continueWith,
  currentStep,
  finish,
  isComplete,
  noteCopy,
  reach,
  startBuild,
  stepLine,
  stepText,
  type Build,
  type StepState
} from '@src/renderer/src/sessions/start-steps'

/** Kopieren beim Anlegen ehrlich zeigen (worktree-management/25). */
const states = (build: Build): Record<string, StepState> =>
  Object.fromEntries(build.steps.map((step) => [step.key, step.state]))
const copying = (build: Build) => build.steps.find((step) => step.key === 'copying')!
const fresh = () => startBuild(0, { worktree: { kind: 'new' } })
const ticket = '.scratch/board/issues/12-karte.md'

describe('Nichts zu kopieren (worktree-management/25)', () => {
  it('ohne Treffer in .worktreeinclude endet der Schritt als „Nichts zu kopieren“, nicht „Dateien kopiert“', () => {
    const noted = noteCopy(reach(fresh(), 'copying', 5), 'nothing', 6)
    const after = reach(noted, 'folder', 10)
    expect(copying(after).state).toBe('done')
    expect(stepText(copying(after), after)).toBe('Nichts zu kopieren')
  })

  it('die Zeilen bleiben stehen, keine kommt oder geht', () => {
    const keys = Object.keys(states(fresh()))
    expect(Object.keys(states(reach(noteCopy(fresh(), 'nothing', 1), 'folder', 10)))).toEqual(keys)
  })

  it('mit Treffern bleibt es „Dateien kopiert“', () => {
    const after = reach(reach(fresh(), 'copying', 5), 'folder', 10)
    expect(stepText(copying(after), after)).toBe('Dateien kopiert')
  })
})

describe('Ticket-Datei nicht kopiert (worktree-management/25)', () => {
  it('der Schritt zeigt das Ticket als gescheitert, der Start geht weiter', () => {
    // Die Meldung kommt beim Anlegen, vor dem Kopieren.
    const noted = noteCopy(fresh(), { notCopied: ticket }, 3)
    expect(noted.failure).toBeUndefined()
    const running = reach(noted, 'copying', 5)
    expect(stepLine(running)).toBe('Dateien werden kopiert …')
    const after = reach(running, 'folder', 10)
    expect(copying(after).state).toBe('skipped')
    expect(stepText(copying(after), after)).toBe(`Nicht kopiert: ${ticket}.`)
    expect(currentStep(after)?.key).toBe('folder')
  })

  it('der gescheiterte Schritt bleibt bis zum Ende so stehen', () => {
    const after = reach(reach(noteCopy(fresh(), { notCopied: ticket }, 3), 'copying', 5), 'started', 10)
    const merged = continueWith(after, undefined, 20)
    expect(copying(merged).state).toBe('skipped')
    const done = finish(merged, 30)
    expect(copying(done).state).toBe('skipped')
    expect(isComplete(done)).toBe(true)
  })

  it('kommt die Meldung erst nach dem Kopieren, gilt sie trotzdem', () => {
    const after = noteCopy(reach(reach(fresh(), 'copying', 5), 'folder', 10), { notCopied: ticket }, 11)
    expect(copying(after).state).toBe('skipped')
    expect(stepText(copying(after), after)).toBe(`Nicht kopiert: ${ticket}.`)
  })

  it('eine nicht kopierte Ticket-Datei geht vor „Nichts zu kopieren“', () => {
    const noted = noteCopy(noteCopy(reach(fresh(), 'copying', 5), 'nothing', 6), { notCopied: ticket }, 7)
    const after = reach(noted, 'folder', 10)
    expect(stepText(copying(after), after)).toBe(`Nicht kopiert: ${ticket}.`)
  })
})
