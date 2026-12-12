import { describe, expect, it } from 'vitest'
import table from '@fixtures/worktree-setup/setup.json'
import {
  configuredSetup,
  lockfileNames,
  setupOrigins,
  setupPlan,
  type SetupSystem
} from '@src/shared/git/worktree-setup'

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

describe('Woher die Befehle der Vorbereitung kommen (worktree-management/19)', () => {
  it('aus .minimap/worktree.json: die Datei', () => {
    const plan = setupPlan('{"setup":{"posix":["make"]}}', ['package-lock.json'], 'posix')!
    expect(setupOrigins(plan, ['package-lock.json'])).toEqual([{ file: '.minimap/worktree.json' }])
  })

  it('aus Lockdateien: je Befehl seine Lockdatei', () => {
    const lockfiles = ['uv.lock', 'yarn.lock', 'package-lock.json']
    const plan = setupPlan(undefined, lockfiles, 'windows')!
    expect(setupOrigins(plan, lockfiles)).toEqual([
      { file: 'yarn.lock', command: 'yarn' },
      { file: 'uv.lock', command: 'uv sync' }
    ])
  })
})
