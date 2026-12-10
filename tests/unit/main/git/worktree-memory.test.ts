import { describe, expect, it, vi } from 'vitest'
import { createWorktreeMemory } from '../../../../src/main/git/worktree-memory'
import type { AppData } from '../../../../src/main/ports/app-data'

function memoryOf(stored: unknown, read = () => stored) {
  const setKey = vi.fn()
  const log = { error: vi.fn() }
  const appData = { read, setKey, update: vi.fn() } as unknown as AppData
  return { memory: createWorktreeMemory(appData, log), setKey, log }
}

describe('Gedächtnis der Worktrees im Benutzerdatenordner', () => {
  it('liest je Umgebung und Worktree Besitzer, Basis und ob Commits voraus waren', () => {
    const { memory } = memoryOf({
      '/repo': {
        '/repo.worktrees/login': {
          owner: { kind: 'ticket', feature: 'auth', number: '07' },
          base: 'develop',
          hadCommits: true
        }
      }
    })
    expect(memory.recall('/repo', '/repo.worktrees/login')).toEqual({
      owner: { kind: 'ticket', feature: 'auth', number: '07' },
      base: 'develop',
      hadCommits: true
    })
    expect(memory.recall('/repo', '/repo.worktrees/other')).toEqual({})
    expect(memory.recall('/other', '/repo.worktrees/login')).toEqual({})
  })

  it('ungültige Teile gelten als nicht gesetzt, die übrigen bleiben', () => {
    const { memory } = memoryOf({
      '/repo': {
        '/repo.worktrees/a': { owner: { kind: 'boss' }, base: 7, hadCommits: true },
        '/repo.worktrees/b': 'kaputt'
      },
      '/kaputt': 3
    })
    expect(memory.recall('/repo', '/repo.worktrees/a')).toEqual({
      owner: undefined,
      base: undefined,
      hadCommits: true
    })
    expect(memory.recall('/repo', '/repo.worktrees/b')).toEqual({})
    expect(memory.recall('/kaputt', '/x')).toEqual({})
  })

  it('eine unlesbare Datei gilt als leer und steht im Protokoll', () => {
    const { memory, log } = memoryOf(undefined, () => {
      throw new Error('gesperrt')
    })
    expect(memory.recall('/repo', '/wt')).toEqual({})
    expect(log.error).toHaveBeenCalledWith('worktrees.read', expect.any(Error))
  })

  it('schreibt „hatte Commits“ nur beim ersten Mal und behält andere Worktrees', () => {
    const { memory, setKey } = memoryOf({ '/repo': { '/repo.worktrees/a': { base: 'main' } } })
    memory.rememberCommits('/repo', '/repo.worktrees/b')
    memory.rememberCommits('/repo', '/repo.worktrees/b')
    expect(setKey).toHaveBeenCalledTimes(1)
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { base: 'main' },
      '/repo.worktrees/b': { hadCommits: true }
    })
    expect(memory.recall('/repo', '/repo.worktrees/b')).toEqual({ hadCommits: true })
  })
})
