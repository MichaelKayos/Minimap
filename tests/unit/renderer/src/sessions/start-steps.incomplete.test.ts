import { describe, expect, it } from 'vitest'
import {
  currentStep,
  fail,
  incomplete,
  isComplete,
  showsGitMessage,
  startBuild,
  stepDetails,
  stepLine,
  withGitMessage
} from '@src/renderer/src/sessions/start-steps'

/** Der Aufbau, wenn Anlegen scheitert, der Worktree aber halb steht (worktree-management/17). */
describe('Worktree unvollständig', () => {
  const build = startBuild(0, { worktree: { kind: 'new' } })

  it('„Worktree anlegen“ heißt „Worktree unvollständig“, der Grund steht darunter, nichts ist fertig', () => {
    const half = incomplete(build, 'Git hat den Worktree nicht fertig angelegt.', 300)
    expect(currentStep(half)).toMatchObject({ key: 'worktree', state: 'incomplete', endedAt: 300 })
    expect(stepLine(half)).toBe('Worktree unvollständig')
    expect(half.failure).toBe('Git hat den Worktree nicht fertig angelegt.')
    expect(isComplete(half)).toBe(false)
  })

  it('läuft gerade ein anderer Schritt, scheitert er wie sonst', () => {
    const later = startBuild(0)
    expect(currentStep(incomplete(later, 'nein', 10))?.state).toBe('failed')
  })
})

describe("Git's Zeile unter dem gescheiterten Anlegen", () => {
  const build = startBuild(0, { worktree: { kind: 'new' } })

  it('nur mit einer Zeile von Git, nur an einem gescheiterten oder halben Schritt', () => {
    const failed = fail(build, 'Der Worktree wurde nicht angelegt: Git lehnte ab.', 10)
    expect(withGitMessage(failed, undefined)).toBe(failed)
    const shown = withGitMessage(failed, 'fatal: invalid reference: nope')
    expect(shown.gitMessage).toBe('fatal: invalid reference: nope')
    const [worktree, copying] = shown.steps
    expect(showsGitMessage(worktree!, shown)).toBe(true)
    expect(showsGitMessage(copying!, shown)).toBe(false)
    expect(showsGitMessage(worktree!, failed)).toBe(false)
    const half = withGitMessage(incomplete(build, 'halb', 10), 'error: unable to create file a.txt')
    expect(showsGitMessage(half.steps[0]!, half)).toBe(true)
  })

  it("aufklappbar ist höchstens eins: die Ausgabe der Vorbereitung oder Git's Zeile", () => {
    const failed = withGitMessage(fail(build, 'nein', 10), 'fatal: nope')
    expect(stepDetails(failed.steps[0]!, failed)).toEqual([{ key: 'gitMessage', text: 'fatal: nope' }])
    expect(stepDetails(failed.steps[1]!, failed)).toEqual([])
    expect(stepDetails({ key: 'setup', state: 'running' }, { output: '> npm ci' })).toEqual([
      { key: 'output', text: '> npm ci' }
    ])
  })
})
