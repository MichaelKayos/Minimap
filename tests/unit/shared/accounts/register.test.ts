import { describe, expect, it } from 'vitest'
import type { Account } from '@src/shared/accounts/account'
import {
  duplicateOf,
  isFullPath,
  nameTaken,
  readAccounts,
  removedAccounts,
  withAccounts
} from '@src/shared/accounts/register'

const host = { firstFolder: '/home/a/.claude', platform: 'posix' } as const
const hash = (digit: string) => digit.repeat(64)
const entry = (id: string, name: string, extra: object = {}) => ({
  id,
  provider: 'claude',
  name,
  folder: `/home/a/.claude-${name.toLowerCase()}`,
  ...extra
})
const first = { id: 'claude', provider: 'claude', name: 'Claude', folder: host.firstFolder }
const read = (accounts: unknown, on: Parameters<typeof readAccounts>[1] = host) => readAccounts({ accounts }, on)
const ids = (accounts: readonly Account[]) => accounts.map(({ id }) => id)

describe('Kontenregister lesen', () => {
  it('kennt ohne Datei genau das erste Konto mit der bisherigen Instanz-ID und dem heutigen Ordner', () => {
    expect(readAccounts(undefined, host)).toEqual({ accounts: [first], invalid: [] })
  })

  it('verliert nur den kaputten Eintrag', () => {
    const { accounts, invalid } = read([
      entry('claude:a', 'Arbeit'),
      { id: 'claude:b' },
      null,
      entry('claude:c', 'Kunde', { folder: 'relativ/ordner' }),
      entry('claude:a', 'Doppelt'),
      entry('codex', 'Fremd'),
      entry('claude:d', 'Labor', { accountId: hash('d') })
    ])
    expect(ids(accounts)).toEqual(['claude', 'claude:a', 'claude:d'])
    expect(accounts[2]?.accountId).toBe(hash('d'))
    expect(invalid).toEqual([
      { index: 1, reason: 'shape' },
      { index: 2, reason: 'shape' },
      { index: 3, reason: 'folder' },
      { index: 4, reason: 'id' },
      { index: 5, reason: 'id' }
    ])
  })

  it('verwirft eine Kontokennung, die kein Hash ist, und behält das Konto', () => {
    const { accounts, invalid } = read([entry('claude:a', 'Arbeit', { accountId: 'jemand@example.org' })])
    expect(accounts[1]).toEqual(entry('claude:a', 'Arbeit'))
    expect(invalid).toEqual([])
  })

  it('liest eine Liste in falscher Form als leer', () => {
    expect(read('kaputt')).toEqual({ accounts: [first], invalid: [{ reason: 'shape' }] })
  })

  it('nimmt für das erste Konto immer den heutigen Ordner; eine Kennung aus einem anderen gilt nicht', () => {
    const stored = [{ ...first, name: 'Privat', accountId: hash('a') }]
    expect(read(stored).accounts).toEqual([{ ...first, name: 'Privat', accountId: hash('a') }])
    const moved = read(stored, { ...host, firstFolder: '/anders' })
    expect(moved.accounts).toEqual([{ ...first, name: 'Privat', folder: '/anders' }])
  })

  it('stellt das erste Konto nach vorn und gibt Geschriebenes gleich zurück', () => {
    const accounts = read([entry('claude:a', 'Arbeit'), first]).accounts
    expect(ids(accounts)).toEqual(['claude', 'claude:a'])
    const content = withAccounts({ fremd: 1 }, accounts)
    expect(content['fremd']).toBe(1)
    expect(readAccounts(content, host).accounts).toEqual(accounts)
  })
})

describe('Entfernte Konten', () => {
  const gone = (id: string, folder: string) => ({ id, provider: 'claude', folder })
  it('liest nur gültige Einträge ohne ein eingetragenes Konto', () => {
    const content = {
      accounts: [entry('claude:da', 'Arbeit')],
      removed: [gone('claude:weg', '/a'), gone('claude:da', '/b'), gone('claude', '/c'), gone('codex:x', '/d'), null, 7]
    }
    expect(removedAccounts(content, host)).toEqual([gone('claude:weg', '/a')])
    for (const removed of [undefined, 'kaputt', {}]) expect(removedAccounts({ removed }, host)).toEqual([])
  })

  it('bleiben beim Schreiben der Konten stehen', () => {
    const content = { removed: [gone('claude:weg', '/a')] }
    expect(withAccounts(content, [])).toEqual({ accounts: [], ...content })
    expect(withAccounts(content, [], [])).toEqual({ accounts: [], removed: [] })
  })
})

describe('Namen und Ordner', () => {
  const { accounts } = read([entry('claude:a', 'Arbeit')])

  it('vergleicht Namen ohne Groß und klein, ohne das Konto selbst', () => {
    expect(nameTaken(accounts, { provider: 'claude', name: 'ARBEIT' })).toBe(true)
    expect(nameTaken(accounts, { provider: 'claude', name: 'ARBEIT' }, 'claude:a')).toBe(false)
    expect(nameTaken(accounts, { provider: 'claude', name: 'Kunde' })).toBe(false)
  })

  it.each([
    ['/a', 'posix', true],
    ['a/b', 'posix', false],
    ['~/.claude-x', 'posix', false],
    ['C:\\Users\\a', 'win32', true],
    ['C:a', 'win32', false],
    ['/a', 'win32', false]
  ] as const)('voller Pfad %s unter %s: %s', (path, platform, full) => {
    expect(isFullPath(path, platform)).toBe(full)
  })
})

describe('Dasselbe Konto zweimal (Q18)', () => {
  const accountId = hash('e')

  it('nennt das spätere Konto doppelt, das frühere nicht', () => {
    const { accounts } = read([entry('claude:a', 'Arbeit', { accountId }), entry('claude:b', 'Kunde', { accountId })])
    expect(duplicateOf(accounts, 'claude:a', 'posix')).toBeUndefined()
    expect(duplicateOf(accounts, 'claude:b', 'posix')?.name).toBe('Arbeit')
    const without = accounts.filter(({ id }) => id !== 'claude:a')
    expect(duplicateOf(without, 'claude:b', 'posix')).toBeUndefined()
  })

  it('hält Konten ohne Kennung nicht für dasselbe', () => {
    const { accounts } = read([entry('claude:a', 'Arbeit'), entry('claude:b', 'Kunde')])
    expect(duplicateOf(accounts, 'claude:b', 'posix')).toBeUndefined()
    expect(duplicateOf(accounts, 'claude:fehlt', 'posix')).toBeUndefined()
  })

  it('erkennt den Ordner eines weiteren Kontos als ersten Ordner, je nach System', () => {
    const { accounts } = read([entry('claude:a', 'Arbeit')], { ...host, firstFolder: '/home/a/.claude-arbeit/' })
    expect(duplicateOf(accounts, 'claude:a', 'posix')?.id).toBe('claude')
    const mixed = { firstFolder: 'c:/users/A/.Claude-X', platform: 'win32' } as const
    const windows = read([entry('claude:a', 'Arbeit', { folder: 'C:\\Users\\a\\.claude-x' })], mixed)
    expect(duplicateOf(windows.accounts, 'claude:a', 'win32')?.id).toBe('claude')
  })
})
