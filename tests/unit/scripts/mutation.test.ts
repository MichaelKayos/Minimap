// Mutationstests der Nacht (testarchitektur/106): eigene Tests je Datei, Reihenfolge, Zählung und Zusammenfassung.
import { describe, expect, it } from 'vitest'
import {
  countMutants,
  fingerprint,
  mutationQueue,
  nightSummary,
  ownTests,
  score
} from '../../../scripts/lib/mutation.mjs'

const tests = [
  'tests/unit/shared/a.test.ts',
  'tests/unit/shared/a.property.test.ts',
  'tests/unit/shared/a.testutil.ts',
  'tests/unit/shared/ab.test.ts',
  'tests/unit/main/ports/b.test.ts',
  'tests/unit/main/app/c.test.ts',
  'tests/unit/shared/i18n/de/d.test.ts'
]

it('nimmt nur die eigenen Tests einer Datei', () => {
  expect(ownTests('src/shared/a.ts', tests)).toEqual([
    'tests/unit/shared/a.property.test.ts',
    'tests/unit/shared/a.test.ts'
  ])
  expect(ownTests('src/shared/fehlt.ts', tests)).toEqual([])
})

it('ändert den Fingerabdruck mit der Datei und mit ihren Tests', () => {
  expect(fingerprint(['a', 'b'])).toBe(fingerprint(['a', 'b']))
  expect(fingerprint(['a', 'b'])).not.toBe(fingerprint(['a', 'c']))
  expect(fingerprint(['ab', ''])).not.toBe(fingerprint(['a', 'b']))
})

describe('mutationQueue', () => {
  const files = [
    'src/shared/a.ts',
    'src/shared/ab.ts',
    'src/main/ports/b.ts',
    'src/main/app/c.ts',
    'src/shared/i18n/de/d.ts',
    'src/shared/ohne-test.ts'
  ]
  const changedAt = new Map([
    ['src/shared/a.ts', 1],
    ['src/shared/ab.ts', 3],
    ['src/main/ports/b.ts', 2]
  ])
  const queue = (state = {}) =>
    mutationQueue({ files, tests, changedAt, hashOf: ({ file }) => `hash ${file}`, state }).map(({ file }) => file)

  it('nimmt zuletzt geänderte Dateien zuerst, nur aus dem Kern und nur mit eigenen Tests', () => {
    expect(queue()).toEqual(['src/shared/ab.ts', 'src/main/ports/b.ts', 'src/shared/a.ts'])
  })

  it('lässt aus, was unverändert ein Ergebnis hat, auch ein gescheitertes', () => {
    expect(
      queue({
        'src/shared/ab.ts': { hash: 'hash src/shared/ab.ts', killed: 1, survived: 0 },
        'src/main/ports/b.ts': { hash: 'hash src/main/ports/b.ts', failed: 'Exit-Code 1' },
        'src/shared/a.ts': { hash: 'alt', killed: 1, survived: 0 }
      })
    ).toEqual(['src/shared/a.ts'])
  })
})

it('zählt Mutanten aus dem Bericht; ohne Tests abgedeckte gelten als überlebend, Fehler nicht', () => {
  const mutants = ['Killed', 'Timeout', 'Survived', 'NoCoverage', 'CompileError', 'Ignored'].map((status) => ({
    status
  }))
  expect(countMutants({ files: { 'src\\shared\\a.ts': { mutants } } }, 'src/shared/a.ts')).toEqual({
    killed: 2,
    survived: 2
  })
  expect(countMutants(undefined, 'src/shared/a.ts')).toEqual({ killed: 0, survived: 0 })
  expect(score({ killed: 2, survived: 1 })).toBe(66.7)
  expect(score({ killed: 0, survived: 0 })).toBeNull()
})

it('nennt Wert, Überlebende je Datei, die Änderung zur Vornacht und was scheiterte', () => {
  const before = { a: { hash: '1', killed: 5, survived: 5 } }
  const after = {
    a: { hash: '2', killed: 8, survived: 2 },
    b: { hash: '1', killed: 1, survived: 3 },
    c: { hash: '1', failed: 'Stryker endete mit Exit-Code 1' }
  }
  const text = nightSummary({ checked: ['a', 'b', 'c'], before, after, left: 7 })
  expect(text).toContain('64,3 % (Vornacht: 50,0 %). Heute 2 Dateien, 7 warten.')
  expect(text).toContain('| b | 25,0 % | 3 | neu |\n| a | 80,0 % | 2 | +30,0 |')
  expect(text).toContain('- c: Stryker endete mit Exit-Code 1')
})
