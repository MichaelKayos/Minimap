import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/new-worktree.json'
import type { PathPlatform } from '../../../../src/shared/path-containment'
import { ownerOfBranch } from '../../../../src/shared/git/worktrees'
import {
  branchesOf,
  showsDirtyWarning,
  ticketNeedsCopy,
  uniqueWorktreeNames,
  worktreeBases,
  worktreeLocation,
  worktreeNames,
  worktreeOwnerOf,
  worktreePurpose,
  worktreeUnavailable,
  type WorktreePurpose
} from '../../../../src/shared/git/new-worktree'

describe('Wofür ein neuer Worktree angelegt wird (fixtures/git/new-worktree.json)', () => {
  it.each(table.purpose)('$name', ({ ticket, expected }) => {
    expect(worktreePurpose(ticket ?? undefined)).toEqual(expected)
  })

  it('der Besitzer, wie ihn das Gedächtnis hält', () => {
    expect(worktreeOwnerOf({ kind: 'ticket', feature: 'board', number: '07', slug: '7-karte' })).toEqual({
      kind: 'ticket',
      feature: 'board',
      number: '07'
    })
    expect(worktreeOwnerOf({ kind: 'feature', feature: 'board' })).toEqual({ kind: 'feature', feature: 'board' })
    expect(worktreeOwnerOf({ kind: 'none' })).toEqual({ kind: 'none' })
  })
})

describe('Name und Branch nach Besitzer (fixtures/git/new-worktree.json)', () => {
  it.each(table.names)('$name', ({ purpose, short, expected }) => {
    expect(worktreeNames(purpose as WorktreePurpose, short)).toEqual(expected)
  })

  it('der Branch ohne Zusatz nennt den Besitzer', () => {
    const names = worktreeNames({ kind: 'ticket', feature: 'board', number: '12', slug: '12-karte' }, 'x')
    expect(ownerOfBranch(names.branch)).toEqual({ kind: 'ticket', feature: 'board', number: '12' })
    expect(ownerOfBranch(worktreeNames({ kind: 'none' }, '7f3a').branch)).toEqual({ kind: 'none' })
  })
})

describe('Eindeutiger Zusatz (fixtures/git/new-worktree.json)', () => {
  it.each(table.unique)('$name', ({ names, branches, folders, expected }) => {
    expect(uniqueWorktreeNames(names, { branches, folders }) ?? null).toEqual(expected)
  })

  it('ein Ticket-Branch mit Zusatz nennt weiter das Ticket', () => {
    const unique = uniqueWorktreeNames(
      { name: 'board-12', branch: 'minimap/board/12-karte' },
      { branches: ['minimap/board/12-karte'], folders: [] }
    )
    expect(ownerOfBranch(unique!.branch)).toEqual({ kind: 'ticket', feature: 'board', number: '12' })
  })
})

describe('Ort neben dem Ordner (fixtures/git/new-worktree.json)', () => {
  it.each(table.location)('$name', ({ platform, environment, worktree, expected }) => {
    expect(worktreeLocation(environment, worktree, platform as PathPlatform) ?? null).toEqual(expected)
  })
})

describe('Basis (fixtures/git/new-worktree.json)', () => {
  it.each(table.branches)('$name', ({ stdout, expected }) => {
    expect(branchesOf(stdout)).toEqual(expected)
  })

  it.each(table.bases)('$name', ({ current, head, branches, expected }) => {
    expect(worktreeBases(current, head, branches)).toEqual(expected)
  })
})

describe('Warnung bei ungespeicherten Änderungen (fixtures/git/new-worktree.json)', () => {
  it.each(table.warning)('$name', ({ choice, changes, expected }) => {
    expect(showsDirtyWarning(choice as 'none' | 'new' | 'existing', changes)).toBe(expected)
  })
})

describe('Datei des Tickets in den Worktree (fixtures/git/new-worktree.json)', () => {
  it.each(table.ticketCopy)('$name', ({ ticket, status, expected }) => {
    expect(ticketNeedsCopy(status, ticket)).toBe(expected)
  })
})

describe('Warum die Auswahl aus ist (fixtures/git/new-worktree.json)', () => {
  it.each(table.unavailable)('$name', ({ availability, expected }) => {
    expect(worktreeUnavailable(availability as Parameters<typeof worktreeUnavailable>[0]) ?? null).toBe(expected)
  })
})
