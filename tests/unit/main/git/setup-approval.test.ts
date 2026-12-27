import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createSetupApprovals } from '@src/main/git/setup-approval'
import type { PathPlatform } from '@src/shared/path-containment'
import { fakeAppData } from '@tests/fakes/app-data'
import type { AppData } from '@src/main/ports/app-data'

function approvalsOf(stored: unknown, platform: PathPlatform = 'posix') {
  const setKey = vi.fn<AppData['setKey']>(() => ({ ok: true }))
  const log = { error: vi.fn() }
  const appData = fakeAppData({
    read: () =>
      stored === 'unreadable'
        ? { ok: false, reason: 'io' }
        : { ok: true, value: stored as Record<string, unknown> | undefined },
    setKey
  })
  return { approvals: createSetupApprovals(jsonWorktrees(appData), log, platform), setKey, log }
}

describe('Zustimmung zu den Befehlen der Vorbereitung je Ordner (Q34)', () => {
  it('gilt nur für genau die gemerkte Liste des Ordners', () => {
    const { approvals } = approvalsOf({ '/repo': { commands: ['npm ci', 'npm run gen'] } })
    expect(approvals.approved('/repo', ['npm ci', 'npm run gen'])).toBe(true)
    expect(approvals.approved('/repo', ['npm ci'])).toBe(false)
    expect(approvals.approved('/repo', ['npm run gen', 'npm ci'])).toBe(false)
    expect(approvals.approved('/anders', ['npm ci', 'npm run gen'])).toBe(false)
  })

  it('merkt die Liste unter dem Ordner, unter Windows ohne Groß und klein und mit /', () => {
    const { approvals, setKey } = approvalsOf(undefined, 'win32')
    approvals.approve('C:\\Repo', ['npm ci'])
    expect(setKey).toHaveBeenCalledWith('worktree-setup.json', 'c:/repo', { commands: ['npm ci'] })
    const stored = approvalsOf({ 'c:/repo': { commands: ['npm ci'] } }, 'win32').approvals
    expect(stored.approved('C:\\REPO', ['npm ci'])).toBe(true)
  })

  it('ein ungültiger Eintrag oder eine unlesbare Datei gilt als nicht zugelassen', () => {
    expect(approvalsOf({ '/repo': { commands: 'npm ci' } }).approvals.approved('/repo', ['npm ci'])).toBe(false)
    const { approvals, log } = approvalsOf('unreadable')
    expect(approvals.approved('/repo', ['npm ci'])).toBe(false)
    expect(log.error).toHaveBeenCalled()
  })

  it('scheitert das Schreiben, bleibt es beim Protokoll', () => {
    const { approvals, setKey, log } = approvalsOf(undefined)
    setKey.mockReturnValue({ ok: false, reason: 'io' })
    expect(() => approvals.approve('/repo', ['npm ci'])).not.toThrow()
    expect(log.error).toHaveBeenCalled()
  })
})

describe('Erteilte Zustimmungen sehen und entziehen (worktree-management/19)', () => {
  it('nennt die zugelassene Liste des Ordners, sonst keine', () => {
    const { approvals } = approvalsOf({ 'c:/repo': { commands: ['npm ci'] } }, 'win32')
    expect(approvals.commandsOf('C:\\Repo')).toEqual(['npm ci'])
    expect(approvals.commandsOf('C:\\Anders')).toBeUndefined()
  })

  it('„Zustimmung entziehen“ entfernt den Eintrag des Ordners; danach fragt Minimap wieder', () => {
    const { approvals, setKey } = approvalsOf(undefined, 'win32')
    expect(approvals.revoke('C:\\Repo')).toBe(true)
    expect(setKey).toHaveBeenCalledWith('worktree-setup.json', 'c:/repo', undefined)
  })

  it('scheitert das Schreiben, sagt es nein und protokolliert', () => {
    const { approvals, setKey, log } = approvalsOf(undefined)
    setKey.mockReturnValue({ ok: false, reason: 'io' })
    expect(approvals.revoke('/repo')).toBe(false)
    expect(log.error).toHaveBeenCalledWith('worktree-setup.write', 'io')
  })
})
