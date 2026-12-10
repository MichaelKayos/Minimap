import { describe, expect, it, vi } from 'vitest'
import { createSetupApprovals } from '../../../../src/main/git/setup-approval'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { PathPlatform } from '../../../../src/shared/path-containment'

function approvalsOf(read: () => unknown, platform: PathPlatform = 'posix') {
  const setKey = vi.fn()
  const log = { error: vi.fn() }
  const appData = { read, setKey, update: vi.fn() } as unknown as AppData
  return { approvals: createSetupApprovals(appData, log, platform), setKey, log }
}

describe('Zustimmung zu den Befehlen der Vorbereitung je Ordner (Q34)', () => {
  it('gilt nur für genau die gemerkte Liste des Ordners', () => {
    const { approvals } = approvalsOf(() => ({ '/repo': { commands: ['npm ci', 'npm run gen'] } }))
    expect(approvals.approved('/repo', ['npm ci', 'npm run gen'])).toBe(true)
    expect(approvals.approved('/repo', ['npm ci'])).toBe(false)
    expect(approvals.approved('/repo', ['npm run gen', 'npm ci'])).toBe(false)
    expect(approvals.approved('/anders', ['npm ci', 'npm run gen'])).toBe(false)
  })

  it('merkt die Liste unter dem Ordner, unter Windows ohne Groß und klein und mit /', () => {
    const { approvals, setKey } = approvalsOf(() => undefined, 'win32')
    approvals.approve('C:\\Repo', ['npm ci'])
    expect(setKey).toHaveBeenCalledWith('worktree-setup.json', 'c:/repo', { commands: ['npm ci'] })
    const stored = approvalsOf(() => ({ 'c:/repo': { commands: ['npm ci'] } }), 'win32').approvals
    expect(stored.approved('C:\\REPO', ['npm ci'])).toBe(true)
  })

  it('ein ungültiger Eintrag oder eine unlesbare Datei gilt als nicht zugelassen', () => {
    expect(approvalsOf(() => ({ '/repo': { commands: 'npm ci' } })).approvals.approved('/repo', ['npm ci'])).toBe(false)
    const { approvals, log } = approvalsOf(() => {
      throw new Error('nicht lesbar')
    })
    expect(approvals.approved('/repo', ['npm ci'])).toBe(false)
    expect(log.error).toHaveBeenCalled()
  })

  it('scheitert das Schreiben, bleibt es beim Protokoll', () => {
    const { approvals, setKey, log } = approvalsOf(() => undefined)
    setKey.mockImplementation(() => {
      throw new Error('voll')
    })
    expect(() => approvals.approve('/repo', ['npm ci'])).not.toThrow()
    expect(log.error).toHaveBeenCalled()
  })
})
