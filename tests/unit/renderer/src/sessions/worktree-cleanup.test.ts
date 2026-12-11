import { describe, expect, it } from 'vitest'
import {
  endingSessions,
  ignoredPreview,
  keptBranches,
  lostSessions,
  nextStep
} from '@src/renderer/src/sessions/worktree-cleanup'
import { sids } from '@tests/fakes/session-id'
import { session } from '../../../builders'

describe('Sessions, die sich nach dem Aufräumen nicht mehr fortsetzen lassen (Q18)', () => {
  it('alle im Worktree, auch archivierte, mit Titel', () => {
    const sessions = [
      session({ id: 'a', title: 'Eins', worktree: '/wt/a' }),
      session({ id: 'b', title: 'Zwei', worktree: '/wt/a', archived: true }),
      session({ id: 'c', title: 'Anderer', worktree: '/wt/b' }),
      session({ id: 'd', title: 'Hauptordner' })
    ]
    expect(lostSessions(sessions, '/wt/a')).toEqual(['Eins', 'Zwei'])
  })

  it('ohne bekannten Stand keine', () => {
    expect(lostSessions(undefined, '/wt/a')).toEqual([])
  })
})

describe('Ignorierte Dateien in der Rückfrage', () => {
  it('höchstens acht, den Rest als Zahl', () => {
    const files = Array.from({ length: 10 }, (_, index) => `f${index}`)
    expect(ignoredPreview(files)).toEqual({ shown: files.slice(0, 8), more: 2 })
    expect(ignoredPreview(['.env'])).toEqual({ shown: ['.env'], more: 0 })
  })
})

describe('Branches, die beim Entfernen verwaister Einträge bleiben (Q30)', () => {
  it('jeder einmal, ohne Einträge ohne Branch', () => {
    expect(keptBranches([{ branch: 'a' }, { branch: null }, { branch: 'a' }, { branch: 'b' }])).toEqual(['a', 'b'])
  })
})

describe('Freie Sessions unter „Wird beendet“ (worktree-management/18, Q38)', () => {
  it('nur freie im Worktree, die Minimap beenden kann; arbeitende, fremde Terminals und andere Worktrees nicht', () => {
    const sessions = [
      session({ id: 'a', title: 'Frei', worktree: '/wt/a', status: 'free', location: 'background' }),
      session({ id: 'b', title: 'Arbeitet', worktree: '/wt/a', status: 'running', location: 'app' }),
      session({ id: 'c', title: 'Im Terminal', worktree: '/wt/a', status: 'free', location: 'terminal' }),
      session({ id: 'd', title: 'Anderswo', worktree: '/wt/b', status: 'free', location: 'background' })
    ]
    expect(endingSessions(sessions, '/wt/a').map(({ id }) => id)).toEqual(sids('a'))
  })
})

describe('Was der Knopf der Rückfrage nach einem Grund tut (worktree-management/18)', () => {
  it.each([
    [undefined, false, 'minimap/x', 'confirm'],
    ['timeout', false, 'minimap/x', 'retry'],
    ['timeout', true, 'minimap/x', 'retry'],
    ['branch-kept', false, 'minimap/x', 'delete-branch'],
    ['branch-kept', false, null, 'none'],
    ['remove-refused', false, 'minimap/x', 'none'],
    ['running', true, 'minimap/x', 'none']
  ] as const)('%s (Branch bleibt: %s, Branch %s): %s', (reason, keepsBranch, branch, expected) => {
    expect(nextStep(reason, keepsBranch, branch)).toBe(expected)
  })
})
