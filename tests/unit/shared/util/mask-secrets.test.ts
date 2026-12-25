import { describe, expect, it } from 'vitest'
import { maskText } from '@src/shared/util/mask-secrets'

/** Vor der Anzeige von Chats und Diffs, mit den Mustern von `credentials.ts` und eigenem Zeichen. */
describe('maskText', () => {
  it.each([
    ['token=abc', 'token=•••'],
    ['password: hunter', 'password: •••'],
    ['"password": "x"', '"password": "•••"'],
    ['Authorization: Bearer abc.def', 'Authorization: Bearer •••'],
    ['Authorization: Basic dXNlcjpwYXNz', 'Authorization: Basic •••'],
    ['github_pat_0123456789', '•••'],
    ['sk-0123456789', '•••'],
    ['https://luis:geheim@github.com/a.git', 'https://•••@github.com/a.git'],
    ['DEPLOY_KEY=abc PASSWORD="a b"', 'DEPLOY_KEY=••• PASSWORD="•••"'],
    ["const apiKey = 'abc'", "const apiKey = '•••'"],
    ['-----BEGIN PRIVATE KEY-----\nabc', '•••']
  ])('blendet aus: %s', (text, shown) => {
    expect(maskText(text)).toBe(shown)
    expect(maskText(shown)).toBe(shown)
  })

  it.each([
    'const key = map.get(id)',
    'sortKey = row.name',
    'if (token === undefined) return',
    'basic usage of the API',
    'docs/03-sk-learn-pipeline-einbauen.md'
  ])('lässt Quelltext und Prosa lesbar: %s', (text) => {
    expect(maskText(text)).toBe(text)
  })
})
