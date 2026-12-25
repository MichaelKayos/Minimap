import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { PathPlatform } from '@src/shared/path-containment'
import { fakeAppData } from '@tests/fakes/app-data'
import type { AppData } from '@src/main/ports/app-data'

function memoryOf(stored: unknown, readable = true, platform: PathPlatform = 'posix') {
  const setKey = vi.fn<AppData['setKey']>(() => ({ ok: true }))
  const log = { error: vi.fn() }
  const appData = fakeAppData({
    read: () =>
      readable ? { ok: true, value: stored as Record<string, unknown> | undefined } : { ok: false, reason: 'io' },
    setKey
  })
  return { memory: createWorktreeMemory(jsonWorktrees(appData), log, platform), setKey, log }
}

describe('Gedächtnis der Worktrees im Benutzerdatenordner', () => {
  it('merkt den vom Autopiloten angelegten Branch über den Neustart bis zur Wiederverwendung des Pfades', () => {
    const { memory, setKey } = memoryOf({})
    const owner = { kind: 'ticket' as const, feature: 'f', number: '01' }
    const branch = 'minimap/f/01-test'
    memory.remember('/repo', '/tree', { owner, base: 'main', automaticBranch: branch })
    const restored = memoryOf({ '/repo': setKey.mock.calls[0]![2] }).memory
    expect(restored.recall('/repo', '/tree', branch).automaticBranch).toBe(branch)
    restored.remember('/repo', '/tree', { owner, base: 'main' })
    expect(restored.recall('/repo', '/tree', branch).automaticBranch).toBeUndefined()
  })

  it('liest je Umgebung und Worktree Besitzer, Basis und den Branch, der Commits voraus hatte', () => {
    const { memory } = memoryOf({
      '/repo': {
        '/repo.worktrees/login': {
          owner: { kind: 'ticket', feature: 'auth', number: '07' },
          base: 'develop',
          commitsOn: 'minimap/auth/07'
        }
      }
    })
    expect(memory.recall('/repo', '/repo.worktrees/login', 'minimap/auth/07')).toEqual({
      owner: { kind: 'ticket', feature: 'auth', number: '07' },
      base: 'develop',
      hadCommits: true
    })
    expect(memory.recall('/repo', '/repo.worktrees/other', 'x')).toEqual({ hadCommits: false })
    expect(memory.recall('/other', '/repo.worktrees/login', 'minimap/auth/07')).toEqual({ hadCommits: false })
  })

  it('merkt Besitzer und Basis eines neuen Worktrees, frühere Commits gelten nicht mehr', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': { commitsOn: 'minimap/a' }, '/x': {} } })
    memory.remember('/repo', '/repo.worktrees/a', { owner: { kind: 'feature', feature: 'board' }, base: 'main' })
    expect(memory.recall('/repo', '/repo.worktrees/a', 'minimap/a')).toEqual({
      owner: { kind: 'feature', feature: 'board' },
      base: 'main',
      hadCommits: false
    })
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { owner: { kind: 'feature', feature: 'board' }, base: 'main', prepared: false },
      '/x': {}
    })
  })

  it('ein anderer Branch im selben Ordner beginnt ohne Commits voraus', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/a': { commitsOn: 'minimap/alt' } } })
    expect(memory.recall('/repo', '/repo.worktrees/a', 'minimap/neu').hadCommits).toBe(false)
    expect(memory.recall('/repo', '/repo.worktrees/a', null).hadCommits).toBe(false)
  })

  it('ungültige Teile gelten als nicht gesetzt, die übrigen bleiben', () => {
    const { memory } = memoryOf({
      '/repo': {
        '/repo.worktrees/a': { owner: { kind: 'boss' }, base: 7, commitsOn: 'b' },
        '/repo.worktrees/b': 'kaputt'
      },
      '/kaputt': 3
    })
    expect(memory.recall('/repo', '/repo.worktrees/a', 'b')).toEqual({
      owner: undefined,
      base: undefined,
      hadCommits: true
    })
    expect(memory.recall('/repo', '/repo.worktrees/b', 'b')).toEqual({ hadCommits: false })
    expect(memory.recall('/kaputt', '/x', 'b')).toEqual({ hadCommits: false })
  })

  it('eine unlesbare Datei gilt als leer und steht im Protokoll', () => {
    const { memory, log } = memoryOf(undefined, false)
    expect(memory.recall('/repo', '/wt', 'b')).toEqual({ hadCommits: false })
    expect(log.error).toHaveBeenCalledWith('worktrees.read', 'io')
  })

  it('schreibt „hatte Commits“ nur beim ersten Mal je Branch und behält andere Worktrees', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': { base: 'main' } } })
    memory.rememberCommits('/repo', '/repo.worktrees/b', 'minimap/b')
    memory.rememberCommits('/repo', '/repo.worktrees/b', 'minimap/b')
    expect(setKey).toHaveBeenCalledTimes(1)
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { base: 'main' },
      '/repo.worktrees/b': { commitsOn: 'minimap/b' }
    })
    memory.rememberCommits('/repo', '/repo.worktrees/b', 'minimap/b2')
    expect(setKey).toHaveBeenCalledTimes(2)
    expect(memory.recall('/repo', '/repo.worktrees/b', 'minimap/b').hadCommits).toBe(false)
  })

  it('vergisst Worktrees, die Git nicht mehr nennt; schreibt nur, wenn einer wegfiel', () => {
    const { memory, setKey } = memoryOf({
      '/repo': { '/repo.worktrees/a': { base: 'main' }, '/repo.worktrees/b': { commitsOn: 'x' } }
    })
    memory.keepOnly('/repo', ['/repo.worktrees/a', '/repo.worktrees/b'])
    expect(setKey).not.toHaveBeenCalled()
    memory.keepOnly('/repo', ['/repo.worktrees/a'])
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', { '/repo.worktrees/a': { base: 'main' } })
    expect(memory.recall('/repo', '/repo.worktrees/b', 'x').hadCommits).toBe(false)
    memory.keepOnly('/neu', [])
    expect(setKey).toHaveBeenCalledTimes(1)
  })

  it('unter Windows gleichen Pfade ohne Groß und klein und mit beiden Trennern', () => {
    const { memory, setKey } = memoryOf(
      { 'C:/Repo': { 'C:/Repo.worktrees/A': { commitsOn: 'b' } } },
      undefined,
      'win32'
    )
    expect(memory.recall('c:\\repo', 'c:\\repo.worktrees\\a', 'b').hadCommits).toBe(true)
    memory.keepOnly('C:\\Repo', ['c:/repo.worktrees/a'])
    expect(setKey).not.toHaveBeenCalled()
  })
})

describe('Port-Block je Worktree (worktree-management/07)', () => {
  it('vergibt beim ersten Fragen den niedrigsten freien Block über alle Umgebungen und merkt ihn', () => {
    const { memory, setKey } = memoryOf({
      '/repo': { '/repo.worktrees/a': { base: 'main', portBase: 41000 } },
      '/other': { '/other.worktrees/x': { portBase: 41010 } }
    })
    expect(memory.portBaseOf('/repo', '/repo.worktrees/b')).toBe(41020)
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { base: 'main', portBase: 41000 },
      '/repo.worktrees/b': { portBase: 41020 }
    })
  })

  it('ein vergebener Block bleibt dem Worktree, ohne neu zu schreiben', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': { portBase: 41030 } } })
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41030)
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41030)
    expect(setKey).not.toHaveBeenCalled()
  })

  it('zwei neue Worktrees nacheinander bekommen verschiedene Blöcke', () => {
    const { memory } = memoryOf({})
    const first = memory.portBaseOf('/repo', '/repo.worktrees/a')
    const second = memory.portBaseOf('/other', '/other.worktrees/a')
    expect(first).toBe(41000)
    expect(second).toBe(41010)
  })

  it('ein neu angelegter Worktree am selben Ort fragt neu nach einem Block', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/a': { portBase: 41000 } } })
    memory.remember('/repo', '/repo.worktrees/a', { owner: { kind: 'none' }, base: 'main' })
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41000)
    expect(memory.recall('/repo', '/repo.worktrees/a', null)).toEqual({
      owner: { kind: 'none' },
      base: 'main',
      hadCommits: false
    })
  })

  it('ein ungültiger Block gilt als nicht gesetzt; Besitzer und Basis bleiben', () => {
    const { memory } = memoryOf({
      '/repo': { '/repo.worktrees/a': { base: 'main', portBase: 41005 }, '/repo.worktrees/b': { portBase: 'x' } }
    })
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41000)
    expect(memory.recall('/repo', '/repo.worktrees/a', null).base).toBe('main')
    expect(memory.portBaseOf('/repo', '/repo.worktrees/b')).toBe(41010)
  })

  it('ein vergessener Worktree gibt seinen Block frei', () => {
    const { memory } = memoryOf({
      '/repo': { '/repo.worktrees/a': { portBase: 41000 }, '/repo.worktrees/b': { portBase: 41010 } }
    })
    memory.keepOnly('/repo', ['/repo.worktrees/b'])
    expect(memory.portBaseOf('/repo', '/repo.worktrees/c')).toBe(41000)
  })

  it('kann die Datei nicht geschrieben werden, gilt der Block bis zum Beenden trotzdem', () => {
    const { memory, setKey, log } = memoryOf({})
    setKey.mockReturnValue({ ok: false, reason: 'io' })
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41000)
    expect(memory.portBaseOf('/repo', '/repo.worktrees/a')).toBe(41000)
    expect(log.error).toHaveBeenCalled()
  })
})

describe('Entfernte Worktrees (worktree-management/11)', () => {
  it('merkt sie ohne alles andere und vergisst sie nicht, wenn Git sie nicht mehr nennt', () => {
    const { memory, setKey } = memoryOf({
      '/repo': { '/repo.worktrees/a': { owner: { kind: 'none' }, base: 'main', portBase: 41000 } }
    })
    expect(memory.isOwn('/repo', '/repo.worktrees/a')).toBe(true)
    memory.markRemoved('/repo', ['/repo.worktrees/a'])
    expect(setKey).toHaveBeenLastCalledWith('worktrees.json', '/repo', { '/repo.worktrees/a': { removed: true } })
    memory.keepOnly('/repo', [])
    expect(memory.removedOf('/repo')).toEqual(['/repo.worktrees/a'])
    expect(memory.isOwn('/repo', '/repo.worktrees/a')).toBe(false)
    expect(setKey).toHaveBeenCalledTimes(1)
  })

  it('ein neuer Worktree am selben Ort beginnt ohne', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/a': { removed: true } } })
    expect(memory.removedOf('/repo')).toEqual(['/repo.worktrees/a'])
    memory.remember('/repo', '/repo.worktrees/a', { owner: { kind: 'none' }, base: 'main' })
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('ein fremder Worktree gehört Minimap nicht', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/b': { commitsOn: 'x' } } })
    expect(memory.isOwn('/repo', '/repo.worktrees/b')).toBe(false)
    expect(memory.isOwn('/repo', '/repo.worktrees/c')).toBe(false)
  })

  it('ein ungültiger Wert für „entfernt“ fällt weg, der Rest bleibt', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/a': { removed: 'ja', base: 'main' } } })
    expect(memory.removedOf('/repo')).toEqual([])
    expect(memory.recall('/repo', '/repo.worktrees/a', null).base).toBe('main')
  })
})

describe('Nicht vorbereitet (worktree-management/19, für Ticket 20)', () => {
  it('merkt `prepared: false`, wenn die Vorbereitung nicht bis zum Ende lief, und vergisst es danach', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': { base: 'main', portBase: 41010 } } })
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(true)
    memory.markPrepared('/repo', '/repo.worktrees/a', false)
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(false)
    expect(setKey).toHaveBeenLastCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { base: 'main', portBase: 41010, prepared: false }
    })
    memory.markPrepared('/repo', '/repo.worktrees/a', true)
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(true)
    expect(setKey).toHaveBeenLastCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { base: 'main', portBase: 41010 }
    })
  })

  it('liest `prepared: false` aus der Datei; ein Eintrag ohne die Angabe (aus älteren Läufen) gilt als vorbereitet', () => {
    const { memory } = memoryOf({ '/repo': { '/repo.worktrees/a': { prepared: false }, '/repo.worktrees/alt': {} } })
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(false)
    expect(memory.isPrepared('/repo', '/repo.worktrees/alt')).toBe(true)
  })

  it('ein neuer Worktree beginnt nicht vorbereitet: Endet Minimap während der ersten Vorbereitung, bleibt es so', () => {
    const { memory, setKey } = memoryOf({})
    memory.remember('/repo', '/repo.worktrees/a', { owner: { kind: 'none' }, base: 'main' })
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(false)
    expect(setKey).toHaveBeenLastCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { owner: { kind: 'none' }, base: 'main', prepared: false }
    })
    memory.markPrepared('/repo', '/repo.worktrees/a', true)
    expect(memory.isPrepared('/repo', '/repo.worktrees/a')).toBe(true)
  })

  it('schreibt nichts, wenn sich nichts ändert', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': {} } })
    memory.markPrepared('/repo', '/repo.worktrees/a', true)
    expect(setKey).not.toHaveBeenCalled()
  })
})
