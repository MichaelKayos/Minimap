import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/new-worktree.json'
import type { PathPlatform } from '@src/shared/path-containment'
import { ownerOfBranch } from '@src/shared/git/worktrees'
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
} from '@src/shared/git/new-worktree'

describe('Wofür ein neuer Worktree angelegt wird (fixtures/git/new-worktree.json)', () => {
  it.each(table.purpose)('$name', (entry) => {
    const feature = 'feature' in entry ? entry.feature : undefined
    expect(worktreePurpose(entry.ticket ?? undefined, feature)).toEqual(entry.expected)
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
    expect(ownerOfBranch(worktreeNames({ kind: 'feature', feature: 'board' }, 'x').branch)).toEqual({
      kind: 'feature',
      feature: 'board'
    })
  })

  it('ein Feature-Branch mit Zusatz nennt weiter das Feature (Q33)', () => {
    const names = worktreeNames({ kind: 'feature', feature: 'board' }, 'x')
    const unique = uniqueWorktreeNames(names, { branches: [names.branch], folders: [] })
    expect(unique).toEqual({ name: 'board-2', branch: 'minimap/board/feature-2' })
    expect(ownerOfBranch(unique!.branch)).toEqual({ kind: 'feature', feature: 'board' })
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
  it.each(table.location)('$name', (entry) => {
    const { platform, environment, worktree, expected } = entry
    const location = 'location' in entry ? entry.location : undefined
    expect(worktreeLocation(environment, worktree, platform as PathPlatform, location) ?? null).toEqual(expected)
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

describe('Warnung bei offenen Änderungen (fixtures/git/new-worktree.json)', () => {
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

it('benennt das Paket nach dem Titel, auch bei führender Zahl ohne Ticketbesitzer', () => {
  const names = worktreeNames({ kind: 'package', title: '42 Grüße' }, 'abcd')
  expect(names).toEqual({ name: 'package-42-grusse-abcd', branch: 'minimap/package-42-grusse-abcd' })
  expect(ownerOfBranch(names.branch)).toEqual({ kind: 'none' })
})
