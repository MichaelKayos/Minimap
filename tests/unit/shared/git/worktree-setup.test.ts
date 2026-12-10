import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/worktree-setup/setup.json'
import {
  appendOutput,
  configuredSetup,
  lockfileNames,
  setupPlan,
  type SetupSystem
} from '../../../../src/shared/git/worktree-setup'

describe('Vorbereitung aus .minimap/worktree.json oder der Lockdatei (fixtures/worktree-setup/setup.json)', () => {
  it.each(table.plans)('$name', ({ config, lockfiles, system, expected }) => {
    expect(setupPlan(config ?? undefined, lockfiles, system as SetupSystem) ?? null).toEqual(expected)
  })

  it('ohne Datei keine Befehle aus der Datei', () => {
    expect(configuredSetup(undefined, 'posix')).toBeUndefined()
  })

  it('ein JSON ohne Objekt gilt als nicht gesetzt', () => {
    expect(configuredSetup('[]', 'windows')).toBeUndefined()
    expect(configuredSetup('null', 'windows')).toBeUndefined()
  })

  it('jede Lockdatei einmal', () => {
    const names = lockfileNames()
    expect(new Set(names).size).toBe(names.length)
    expect(names).toContain('package-lock.json')
  })
})

describe('Ausgabe der Vorbereitung', () => {
  it('hängt an und behält das Ende', () => {
    expect(appendOutput('abc', 'def', 4)).toBe('cdef')
    expect(appendOutput('', 'ab', 4)).toBe('ab')
  })
})
