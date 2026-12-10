import { describe, expect, it, vi } from 'vitest'
import { createWorktreeMemory } from '../../../../src/main/git/worktree-memory'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { PathPlatform } from '../../../../src/shared/path-containment'

function memoryOf(stored: unknown, read = () => stored, platform: PathPlatform = 'posix') {
  const setKey = vi.fn()
  const log = { error: vi.fn() }
  const appData = { read, setKey, update: vi.fn() } as unknown as AppData
  return { memory: createWorktreeMemory(appData, log, platform), setKey, log }
}

describe('Gedächtnis der Worktrees im Benutzerdatenordner', () => {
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
      '/repo.worktrees/a': { owner: { kind: 'feature', feature: 'board' }, base: 'main' },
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
    const { memory, log } = memoryOf(undefined, () => {
      throw new Error('gesperrt')
    })
    expect(memory.recall('/repo', '/wt', 'b')).toEqual({ hadCommits: false })
    expect(log.error).toHaveBeenCalledWith('worktrees.read', expect.any(Error))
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
