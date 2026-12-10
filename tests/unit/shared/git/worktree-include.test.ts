import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/worktree-setup/include.json'
import {
  includedIn,
  includePlan,
  matchesInclude,
  parseIgnoredEntries,
  parseWorktreeInclude
} from '../../../../src/shared/git/worktree-include'

describe('Ignorierte Einträge aus git ls-files (fixtures/worktree-setup/include.json)', () => {
  it('Dateien und ganz ignorierte Ordner, aufgezeichnet', () => {
    expect(parseIgnoredEntries(table.ignored.output)).toEqual(table.ignored.expected)
  })

  it('Pfade, die den Ordner verlassen, fallen weg', () => {
    expect(parseIgnoredEntries(table.ignoredOutside.output)).toEqual(table.ignoredOutside.expected)
  })

  it('leere Ausgabe: nichts', () => {
    expect(parseIgnoredEntries('')).toEqual([])
  })
})

describe('Muster aus .worktreeinclude (fixtures/worktree-setup/include.json)', () => {
  it.each(table.matches)('$name', ({ include, path, expected }) => {
    expect(matchesInclude(parseWorktreeInclude(include), path)).toBe(expected)
  })

  it('ein Ordner-Muster trifft den Ordner selbst', () => {
    expect(matchesInclude(parseWorktreeInclude('certs/'), 'certs', true)).toBe(true)
  })
})

describe('Was kopiert und was durchsucht wird (fixtures/worktree-setup/include.json)', () => {
  it.each(table.plans)('$name', ({ include, entries, expected }) => {
    expect(includePlan(parseWorktreeInclude(include), entries)).toEqual(expected)
  })

  it.each(table.search)('$name', ({ include, folder, files, expected }) => {
    const rules = parseWorktreeInclude(include)
    expect(files.filter((file) => includedIn(rules, folder, file))).toEqual(expected)
  })
})
