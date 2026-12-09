import { describe, expect, it } from 'vitest'
import { sha1OfBytes, sha256OfBytes, sha256OfText } from '../../../../../src/main/adapters/node-hash'

describe('node-hash', () => {
  it('rechnet SHA-256 eines Textes in UTF-8, hex', () => {
    expect(sha256OfText('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256OfText('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('rechnet SHA-256 von Bytes gleich wie von Text', () => {
    expect(sha256OfBytes(Buffer.from('äöü', 'utf8'))).toBe(sha256OfText('äöü'))
  })

  it('rechnet SHA-1 über Bytes, hex', () => {
    expect(sha1OfBytes(Buffer.from('abc'))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
  })
})
