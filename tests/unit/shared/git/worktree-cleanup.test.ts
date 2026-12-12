import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-cleanup.json'
import {
  baseCheckedOut,
  branchDeletion,
  cleanUpOffer,
  cleanUpRefusal,
  ignoredFilesOf,
  pruneCandidates,
  sameEntries,
  type CleanUpFacts,
  withOffBase
} from '@src/shared/git/worktree-cleanup'
import type { WorktreeState } from '@src/shared/git/worktrees'

describe('Angebot „Aufräumen“ (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.offer)('$name', ({ state, expected, ...given }) => {
    expect(cleanUpOffer(state as WorktreeState | null, given)).toBe(expected)
  })
})

describe('Ein Maßstab: Basis im Hauptordner ausgecheckt (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.base)('$name', ({ base, mainBranch, expected }) => {
    expect(baseCheckedOut(base, mainBranch)).toBe(expected)
  })
})

describe('Prüfung vor dem Aufräumen (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.refusal)('$name', ({ facts, expected }) => {
    const { mergedIntoMain, ...rest } = facts
    const given = { ...rest, mergedIntoMain: mergedIntoMain ?? undefined } as CleanUpFacts
    expect(cleanUpRefusal(given) ?? null).toBe(expected)
  })
})

describe('Wie Aufräumen den Branch löscht (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.deletion)('$name', ({ state, expected }) => {
    expect(branchDeletion(state as WorktreeState)).toBe(expected)
  })
})

describe('Einträge, die „Eintrag entfernen …“ entfernt (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.prune)('$name', ({ entries, expected }) => {
    expect(pruneCandidates(entries)).toEqual(expected)
  })
})

describe('Ignorierte Dateien aus `ls-files -z` (fixtures/git/worktree-cleanup.json)', () => {
  it.each(table.ignored)('$name', ({ output, expected }) => {
    expect(ignoredFilesOf(output)).toEqual(expected)
  })
})

describe('Bestätigte Einträge', () => {
  const entry = (path: string) => ({ path })

  it('dieselben in anderer Reihenfolge gelten', () => {
    expect(sameEntries(['/b', '/a'], [entry('/a'), entry('/b')])).toBe(true)
  })

  it('einer mehr als bestätigt gilt nicht: `prune` entfernte ihn ungefragt', () => {
    expect(sameEntries(['/a'], [entry('/a'), entry('/b')])).toBe(false)
  })

  it('einer weniger gilt nicht', () => {
    expect(sameEntries(['/a', '/b'], [entry('/a')])).toBe(false)
  })

  it('keiner gilt nicht', () => {
    expect(sameEntries([], [])).toBe(false)
  })
})

describe('withOffBase: die Sicht sagt, wenn der Hauptordner nicht auf der Basis steht (worktree-management/18, Q39)', () => {
  const view = (base: string | null) =>
    ({ path: '/w', branch: 'b', base, owner: { kind: 'none' }, state: { kind: 'merged' }, since: 0 }) as const

  it('auf der Basis ohne offBase, sonst mit dem Branch des Hauptordners, auch ohne Branch', () => {
    expect(withOffBase({ ...view('main') }, { branch: 'main' }).offBase).toBeUndefined()
    expect(withOffBase({ ...view('main') }, { branch: 'feature-x' }).offBase).toEqual({ mainBranch: 'feature-x' })
    expect(withOffBase({ ...view('main') }, undefined).offBase).toEqual({ mainBranch: null })
  })
})
