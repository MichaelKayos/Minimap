import { describe, expect, it } from 'vitest'
import { ignoredPreview, keptBranches, lostSessions } from '../../../../../src/renderer/src/sessions/worktree-cleanup'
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
