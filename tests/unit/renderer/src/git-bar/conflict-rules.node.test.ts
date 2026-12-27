import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import type { WorkingChange } from '@src/shared/git/working-changes'
import {
  abortConfirmBody,
  canContinueOperation,
  canSolveWithClaude,
  claudeConflictRequest,
  conflictPaths,
  openConflictOperation,
  operationHeading
} from '@src/renderer/src/git-bar/conflict-rules'

const change = (path: string, kind: WorkingChange['change'] = 'modified'): WorkingChange => ({
  path,
  from: null,
  change: kind,
  staging: 'unstaged',
  staged: null,
  unstaged: null
})

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('conflict-rules (git-integration/09)', () => {
  it('erkennt nur Merge und Rebase als offene Konflikt-Operation', () => {
    expect(openConflictOperation('merge')).toBe('merge')
    expect(openConflictOperation('rebase')).toBe('rebase')
    expect(openConflictOperation('cherry-pick')).toBeNull()
    expect(openConflictOperation('revert')).toBeNull()
    expect(openConflictOperation('bisect')).toBeNull()
    expect(openConflictOperation(null)).toBeNull()
    expect(openConflictOperation(undefined)).toBeNull()
  })

  it('sammelt genau die Pfade mit Konflikt', () => {
    const changes = [
      change('a.ts', 'conflict'),
      change('b.ts', 'modified'),
      change('c.md', 'conflict'),
      change('d.txt', 'untracked')
    ]
    expect(conflictPaths(changes)).toEqual(['a.ts', 'c.md'])
  })

  it('nennt bei Merge und Rebase die Konfliktzahl oder „Konflikte gelöst“, sonst das Operationswort', () => {
    expect(operationHeading('merge', 2)).toBe('Merge läuft – 2 Konflikte')
    expect(operationHeading('merge', 1)).toBe('Merge läuft – 1 Konflikt')
    expect(operationHeading('merge', 0)).toBe('Merge läuft – Konflikte gelöst')
    expect(operationHeading('rebase', 3)).toBe('Rebase läuft – 3 Konflikte')
    expect(operationHeading('rebase', 0)).toBe('Rebase läuft – Konflikte gelöst')
    expect(operationHeading('cherry-pick', 0)).toBe('Cherry-pick läuft')
  })

  it('erlaubt Fortsetzen erst ohne offene Konflikte und Mit Claude lösen nur mit Konflikten', () => {
    expect(canContinueOperation(0, false)).toBe(true)
    expect(canContinueOperation(1, false)).toBe(false)
    expect(canContinueOperation(0, true)).toBe(false)

    expect(canSolveWithClaude(2, false)).toBe(true)
    expect(canSolveWithClaude(0, false)).toBe(false)
    expect(canSolveWithClaude(2, true)).toBe(false)
  })

  it('baut den Text der Abbrechen-Rückfrage mit Hinweis auf gelöste Konflikte und laufende Sessions (I4)', () => {
    const withOpen = abortConfirmBody('merge', 2, [])
    expect(withOpen).toContain('Merge')
    expect(withOpen).not.toContain('verloren')

    const resolved = abortConfirmBody('rebase', 0, [{ id: sid('s1'), title: 'Agent A', status: 'running' }])
    expect(resolved).toContain('Rebase')
    expect(resolved).toContain('verloren')
    expect(resolved).toContain('1 Session arbeitet in diesem Ordner')
    expect(resolved).toContain('Agent A')
  })

  it('baut den Session-Auftrag für „Mit Claude lösen“ im Hauptordner mit allen Konfliktdateien', () => {
    expect(claudeConflictRequest('merge', [], 'main', 'origin/main')).toBeUndefined()

    const request = claudeConflictRequest('rebase', ['src/a.ts', 'docs/b.md'], 'feat', 'origin/feat')
    expect(request).toBeDefined()
    expect(request?.folder).toBe('')
    expect(request?.worktree).toBeUndefined()
    expect(request?.name).toBe('Konflikte lösen')
    expect(request?.prompt).toContain('Rebase')
    expect(request?.prompt).toContain('src/a.ts')
    expect(request?.prompt).toContain('docs/b.md')
    expect(request?.prompt).toContain('git add')
  })
})
