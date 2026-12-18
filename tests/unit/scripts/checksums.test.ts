// Die Prüfsummen der Pakete (release-workflow/02) im Format von `sha256sum`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checksumLines, writeChecksums } from '../../../scripts/lib/checksums.mjs'

describe('checksumLines', () => {
  it('schreibt Prüfsumme, zwei Leerzeichen und Namen, nach Namen sortiert', () => {
    expect(
      checksumLines([
        { name: 'b.zip', hash: 'bb' },
        { name: 'a.exe', hash: 'aa' }
      ])
    ).toBe('aa  a.exe\nbb  b.zip\n')
  })

  it('lässt SHA256SUMS.txt selbst weg', () => {
    expect(
      checksumLines([
        { name: 'SHA256SUMS.txt', hash: 'ff' },
        { name: 'a.exe', hash: 'aa' }
      ])
    ).toBe('aa  a.exe\n')
  })
})

describe('writeChecksums', () => {
  it('schreibt die SHA-256 der Dateien im Ordner, wie sha256sum sie berechnet', ({ onTestFinished }) => {
    const dir = mkdtempSync(join(tmpdir(), 'minimap-sums-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    writeFileSync(join(dir, 'leer.txt'), '')
    writeFileSync(join(dir, 'abc.txt'), 'abc')
    writeFileSync(join(dir, 'SHA256SUMS.txt'), 'alt')
    writeChecksums(dir)
    expect(readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  abc.txt\n' +
        'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  leer.txt\n'
    )
  })
})
