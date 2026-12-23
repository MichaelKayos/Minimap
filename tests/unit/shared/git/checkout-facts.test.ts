import { describe, expect, it } from 'vitest'
import { checkoutIdOf, headOfStatus, statusWordOf, upstreamWordOf } from '@src/shared/git/checkout-facts'
import type { CheckoutStatus } from '@src/shared/git/checkout-status'

const HASH = '180c31ae806f740d874772cc803cb442599ba5f0'
const clean: CheckoutStatus = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }

describe('headOfStatus', () => {
  it('Branch und Commit aus den Kopfzeilen', () => {
    expect(headOfStatus(`# branch.oid ${HASH}\0# branch.head feature/x\0? neu.txt\0`)).toEqual({
      branch: 'feature/x',
      head: HASH
    })
  })

  it('losgelöster HEAD: leerer Branch', () => {
    expect(headOfStatus(`# branch.oid ${HASH}\0# branch.head (detached)\0`)).toEqual({ branch: '', head: HASH })
  })

  it('ohne Commit (neues Repo): kein Commit', () => {
    expect(headOfStatus('# branch.oid (initial)\0# branch.head main\0')).toEqual({ branch: 'main', head: null })
  })

  it('ohne Kopfzeilen nichts', () => {
    expect(headOfStatus('? neu.txt\0')).toBeUndefined()
  })
})

describe('statusWordOf', () => {
  it.each([
    [clean, 'clean'],
    [{ ...clean, changes: 3 }, 'changes'],
    [{ ...clean, changes: 1, operation: 'rebase' }, 'operation'],
    [{ ...clean, conflicts: 1, operation: 'merge' }, 'conflict'],
    [{ ...clean, conflicts: 1 }, 'conflict']
  ] as const)('%o ergibt %s', (status, word) => {
    expect(statusWordOf(status)).toBe(word)
  })
})

describe('upstreamWordOf', () => {
  it.each([
    [null, null, 'none'],
    [0, 0, 'in-sync'],
    [2, 0, 'ahead'],
    [0, 1, 'behind'],
    [2, 1, 'diverged']
  ] as const)('voraus %s, zurück %s: %s', (ahead, behind, word) => {
    expect(upstreamWordOf({ ...clean, ahead, behind })).toBe(word)
  })
})

describe('checkoutIdOf', () => {
  it('der Hauptordner: leer', () => {
    expect(checkoutIdOf('/repo/.git')).toBe('')
    expect(checkoutIdOf('C:\\repo\\.git')).toBe('')
    expect(checkoutIdOf('/home/worktrees/.git')).toBe('')
  })

  it('ein verknüpfter Worktree: sein Name unter .git/worktrees', () => {
    expect(checkoutIdOf('/repo/.git/worktrees/board-2')).toBe('board-2')
    expect(checkoutIdOf('C:\\repo\\.git\\worktrees\\board-2')).toBe('board-2')
    expect(checkoutIdOf('C:/repo/.git/worktrees/board-2/')).toBe('board-2')
  })
})
