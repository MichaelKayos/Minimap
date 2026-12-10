import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/checkout-status.json'
import {
  operationFrom,
  parseCheckoutStatus,
  sameCheckout,
  statusPaths,
  type CheckoutStatus
} from '../../../../src/shared/git/checkout-status'
import { gitVersionOf, gitVersionSuffices } from '../../../../src/shared/git/git-version'

describe('Zustand des Checkouts aus `git status` (fixtures/git)', () => {
  it.each(table.status)('$name', ({ output, expected }) => {
    expect(parseCheckoutStatus(output) ?? null).toEqual(expected)
  })
})

describe('Pfade aus `git status` im Worktree (fixtures/git)', () => {
  it.each(table.paths)('$name', ({ output, expected }) => {
    expect(statusPaths(output) ?? null).toEqual(expected)
  })
})

describe('Laufende Operation aus dem Git-Ordner (fixtures/git)', () => {
  it.each(table.operations)('$name', ({ present, expected }) => {
    expect(operationFrom(new Set(present))).toBe(expected)
  })
})

describe('Mindestversion von git (fixtures/git)', () => {
  it.each(table.versions)('$output', ({ output, suffices }) => {
    expect(gitVersionSuffices(output)).toBe(suffices)
  })

  it('liest Haupt- und Nebenversion', () => {
    expect(gitVersionOf('git version 2.48.1.windows.1')).toEqual([2, 48])
  })
})

describe('sameCheckout', () => {
  const clean: CheckoutStatus = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }

  it('vergleicht jedes Feld', () => {
    expect(sameCheckout(clean, { ...clean })).toBe(true)
    expect(sameCheckout(clean, { ...clean, ahead: 0, behind: 0 })).toBe(false)
    expect(sameCheckout(clean, { ...clean, operation: 'merge' })).toBe(false)
  })

  it('nichts ist nur gleich nichts', () => {
    expect(sameCheckout(null, null)).toBe(true)
    expect(sameCheckout(clean, null)).toBe(false)
    expect(sameCheckout(null, clean)).toBe(false)
  })
})
