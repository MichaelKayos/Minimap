import { describe, expect, it } from 'vitest'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import { assignmentStatus } from '@src/shared/work-contexts/assignments'
import {
  assignedAt,
  assignedTo,
  checkoutName,
  checkoutOf,
  checkoutPath,
  currentCheckout,
  sessionFolder,
  viewPathOf
} from '@src/renderer/src/work-contexts/checkouts'

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const main = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const tree = '1c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e12'
const row = (contextId: string, checkoutId: string, path: string, status: Assignment['status']): Assignment => ({
  contextId,
  checkoutId,
  path,
  title: contextId === a ? 'A' : 'B',
  state: 'active',
  created: 1,
  status,
  here: false
})

describe('Arbeitsstände und Arbeitskopien in beiden Richtungen (Ticket 75)', () => {
  const rows = [
    row(a, main, 'C:\\repo', 'present'),
    row(a, tree, 'C:/repo.worktrees/git-panel', 'present'),
    row(b, tree, 'C:/repo.worktrees/git-panel', 'present'),
    row(b, main, 'C:/repo.worktrees/alt', 'replaced')
  ]

  it('liest mehrere Stände je Arbeitskopie und mehrere Arbeitskopien je Stand aus demselben Index', () => {
    expect(assignedAt(rows, 'c:\\Repo.worktrees\\git-panel', 'win32').map((one) => one.title)).toEqual(['A', 'B'])
    expect(assignedAt(rows, 'C:/repo', 'win32').map((one) => one.title)).toEqual(['A'])
    expect(assignedTo(rows, a).map((one) => one.path)).toEqual(['C:\\repo', 'C:/repo.worktrees/git-panel'])
    expect(assignedAt(rows, 'C:/repo.worktrees/neu', 'win32')).toEqual([])
  })

  it('zeigt einen ersetzten Verweis nur beim Stand, nie bei der neuen Kopie am alten Pfad', () => {
    expect(assignedAt(rows, 'C:/repo.worktrees/alt', 'win32')).toEqual([])
    expect(assignedTo(rows, b).map((one) => one.status)).toEqual(['present', 'replaced'])
  })

  it('leitet den Zustand nur aus der Identität des Ordners ab', () => {
    expect(assignmentStatus('f1', { kind: 'folder', folder: 'f1' })).toBe('present')
    expect(assignmentStatus('f1', { kind: 'folder', folder: 'f2' })).toBe('replaced')
    expect(assignmentStatus('f1', { kind: 'none' })).toBe('missing')
    expect(assignmentStatus('f1', { kind: 'unreadable' })).toBe('unknown')
  })

  it('benennt Arbeitskopien nach ihrem Branch, sonst nach Ordner oder Hauptordner', () => {
    const naming = {
      environment: '/repo',
      mainBranch: 'main' as string | null,
      worktrees: [{ path: '/repo.worktrees/git-panel', branch: 'feature/git-panel' }],
      mainWord: 'Hauptordner',
      platform: 'posix' as const
    }
    expect(checkoutName('/repo', naming)).toBe('main')
    expect(checkoutName('/repo', { ...naming, mainBranch: null })).toBe('Hauptordner')
    expect(checkoutName('/repo.worktrees/git-panel', naming)).toBe('feature/git-panel')
    expect(checkoutName('/repo.worktrees/fehlt', naming)).toBe('fehlt')
    expect(checkoutPath(null, '/repo')).toBe('/repo')
    expect(checkoutPath('/repo.worktrees/x', '/repo')).toBe('/repo.worktrees/x')
  })

  it('D51: nennt am Eingabefeld das Schreibziel und nur bei Abweichung die aktuelle Arbeitskopie', () => {
    const roots = ['/repo.worktrees/git-panel', '/repo']
    expect(sessionFolder('/repo', '/repo.worktrees/git-panel', roots, 'posix')).toEqual({
      target: '/repo',
      current: '/repo.worktrees/git-panel'
    })
    expect(sessionFolder('C:\\Repo', 'c:/repo', ['C:/repo'], 'win32')).toEqual({ target: 'C:/repo' })
    expect(sessionFolder('/repo', undefined, roots, 'posix')).toEqual({ target: '/repo' })
    // Ein Unterordner als Arbeitsordner nennt seine Arbeitskopie, ohne falsche Abweichung.
    expect(sessionFolder('/repo.worktrees/git-panel/src/api', '/repo.worktrees/git-panel', roots, 'posix')).toEqual({
      target: '/repo.worktrees/git-panel'
    })
    expect(checkoutOf('/anderswo', roots, 'posix')).toBe('/anderswo')
  })

  it('fällt ohne den gewählten Ordner auf den Hauptordner zurück, ohne die Wahl zu raten', () => {
    const trees = [
      { path: 'C:/repo.worktrees/a', state: { kind: 'clean' as const } },
      { path: 'C:/repo.worktrees/b', state: { kind: 'missing' as const } }
    ]
    expect(currentCheckout(undefined, 'C:\\repo', trees, 'win32')).toBe('C:\\repo')
    expect(currentCheckout('C:\\Repo.worktrees\\a', 'C:\\repo', trees, 'win32')).toBe('C:/repo.worktrees/a')
    expect(currentCheckout('C:/repo.worktrees/b', 'C:\\repo', trees, 'win32')).toBe('C:\\repo')
    expect(currentCheckout('C:/repo.worktrees/weg', 'C:\\repo', trees, 'win32')).toBe('C:\\repo')
  })

  it('öffnet die Ansicht mit dem Pfad, wie Git ihn nennt, auch bei anderer Schreibung', () => {
    const trees = [{ path: 'C:/repo.worktrees/a' }]
    expect(viewPathOf('C:\\Repo.worktrees\\a', 'C:\\repo', trees, 'win32')).toBe('C:/repo.worktrees/a')
    expect(viewPathOf('c:\\REPO', 'C:\\repo', trees, 'win32')).toBeNull()
    expect(viewPathOf('C:\\repo.worktrees\\weg', 'C:\\repo', trees, 'win32')).toBeUndefined()
  })
})
