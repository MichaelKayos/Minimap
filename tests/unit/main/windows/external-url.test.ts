import { describe, expect, it } from 'vitest'
import { externalUrl } from '../../../../src/main/windows/external-url'

describe('Adressen für den Browser (A2)', () => {
  it('lässt http und https durch', () => {
    expect(externalUrl('https://example.com/hilfe?x=1#teil')).toBe('https://example.com/hilfe?x=1#teil')
    expect(externalUrl('HTTP://Example.com')).toBe('http://example.com/')
  })

  it('weist andere Schemas ab', () => {
    expect(externalUrl('file:///C:/Windows/System32/calc.exe')).toBeUndefined()
    expect(externalUrl('javascript:alert(1)')).toBeUndefined()
    expect(externalUrl('ms-settings:privacy')).toBeUndefined()
    expect(externalUrl('vscode://file/C:/x')).toBeUndefined()
  })

  it('weist Adressen mit Zugangsdaten ab', () => {
    expect(externalUrl('https://user:geheim@example.com/')).toBeUndefined()
    expect(externalUrl('https://example.com@evil.example/')).toBeUndefined()
  })

  it('weist kaputte Adressen ab', () => {
    expect(externalUrl('https://')).toBeUndefined()
    expect(externalUrl('nur Text')).toBeUndefined()
    expect(externalUrl('')).toBeUndefined()
  })
})
