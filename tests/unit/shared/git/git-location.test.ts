import { describe, expect, it } from 'vitest'
import { isCommitHash, looseRefPath, packedRefHash } from '@src/shared/git/git-location'

const HASH = 'a'.repeat(40)
const OTHER = 'b'.repeat(40)

describe('packedRefHash', () => {
  it('findet die Referenz genau, auch mit Windows-Zeilenenden', () => {
    const text = `# pack-refs with: peeled fully-peeled sorted\r\n${OTHER} refs/heads/feature/main\r\n${HASH} refs/heads/main\r\n`
    expect(packedRefHash(text, 'refs/heads/main')).toBe(HASH)
    expect(packedRefHash(text, 'refs/heads/feature/main')).toBe(OTHER)
  })

  it('übergeht Kommentare, abgeleitete Zeilen und ungültige Hashes', () => {
    const text = `# ${HASH} refs/heads/main\n^${HASH}\nkein-hash refs/heads/main\n`
    expect(packedRefHash(text, 'refs/heads/main')).toBeUndefined()
    expect(packedRefHash('', 'refs/heads/main')).toBeUndefined()
  })
})

describe('isCommitHash und looseRefPath', () => {
  it('erkennt volle Hashes und setzt den Pfad aus den Teilen der Referenz', () => {
    expect(isCommitHash(HASH)).toBe(true)
    expect(isCommitHash('c'.repeat(64))).toBe(true)
    expect(isCommitHash('abc1234')).toBe(false)
    expect(looseRefPath('/repo/.git', 'refs/heads/a/b', { join: (...parts) => parts.join('/') })).toBe(
      '/repo/.git/refs/heads/a/b'
    )
  })
})
