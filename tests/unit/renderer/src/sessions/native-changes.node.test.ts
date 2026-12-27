import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import { changeCount, diffSections, excerpt } from '@src/renderer/src/sessions/native-changes'

const file = parse(nativeChangesResult, {
  cwd: '/repo',
  turns: [],
  partial: false,
  files: [
    {
      entry: 'src/name.ts',
      version: 'first',
      sequence: null,
      actions: [],
      origin: 'workspace',
      state: 'modified',
      before: 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\n',
      after: 'a\nb\nc\ntwo\nthree\nfour\nfive\nseven\neight\n',
      hunks: [
        { start: 1, removed: ['one'], added: ['a', 'b', 'c'] },
        { start: 6, removed: ['six'], added: [] }
      ]
    }
  ]
}).files[0]!

it('berücksichtigt den Zeilenversatz beim Vergleich über mehrere Abschnitte', () => {
  const [first, second] = diffSections(file, true)
  expect(first?.rows[1]?.before).toBeUndefined()
  expect(first?.rows[1]?.after).toEqual({ line: 2, side: 'after', value: 'b' })
  expect(second?.rows[1]).toMatchObject({
    context: true,
    before: { line: 5, value: 'five' },
    after: { line: 7, value: 'five' }
  })
  expect(second?.rows[2]).toEqual({ before: { side: 'before', line: 6, value: 'six' } })
  expect(second?.rows[3]).toMatchObject({ before: { line: 7 }, after: { line: 8, value: 'seven' } })
  expect(diffSections(file, false)[0]?.rows[1]?.after?.value).toBe('a')
})

it('zählt gleichnamige vorgemerkte und weitere Arbeitsänderungen als eine Datei', () => {
  expect(changeCount([file, { ...file, actions: ['unstage'] }])).toEqual({ count: 1, added: 6, removed: 4 })
})
it('verwirft ungültige Zeilenbereiche und zu lange Auszüge', () => {
  expect(excerpt(file, { side: 'after', line: 1 }, 2)).toBe('a\nb')
  expect(excerpt(file, { side: 'before', line: 2 }, 1)).toBeUndefined()
  expect(excerpt(file, { side: 'before', line: 2 }, 99)).toBeUndefined()
  expect(excerpt({ ...file, before: 'x'.repeat(4097) }, { side: 'before', line: 1 }, 1)).toBeUndefined()
})
