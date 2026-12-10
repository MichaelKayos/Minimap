import { describe, expect, it } from 'vitest'
import { isSafeRefName } from '../../../../src/shared/git/ref-name'

describe('isSafeRefName: nur Namen, die git nie als Option liest', () => {
  it.each([
    'main',
    'minimap/feat/01-a',
    'minimap/session-abc',
    'release-1.2',
    'd7d5b1d2bdd3804e9bdae2c103695137a670671a',
    'HEAD',
    'ümlaut'
  ])('nimmt %s', (name) => {
    expect(isSafeRefName(name)).toBe(true)
  })

  it.each([
    ['leer', ''],
    ['Option -D', '-D'],
    ['Option -m', '-m'],
    ['Option --output', '--output=/tmp/x'],
    ['Option -n1', '-n1'],
    ['Bereich ..', 'a..b'],
    ['Leerzeichen', 'a b'],
    ['Tilde', 'a~1'],
    ['Dach', 'a^'],
    ['Doppelpunkt', 'a:b'],
    ['Fragezeichen', 'a?'],
    ['Stern', 'a*'],
    ['eckige Klammer', 'a[b'],
    ['Backslash', 'a\\b'],
    ['Steuerzeichen', 'a\u0001b'],
    ['Zeilenumbruch', 'a\nb'],
    ['DEL', 'a\u007fb'],
    ['@{', 'a@{1}'],
    ['nur @', '@'],
    ['endet auf .lock', 'a.lock'],
    ['endet auf /', 'a/'],
    ['endet auf .', 'a.'],
    ['beginnt mit /', '/a'],
    ['doppelter /', 'a//b'],
    ['Teil beginnt mit .', 'a/.b'],
    ['beginnt mit .', '.a'],
    ['Teil endet auf .lock', 'a.lock/b']
  ])('verweigert %s', (_name, name) => {
    expect(isSafeRefName(name)).toBe(false)
  })
})
