import { expect, it } from 'vitest'
import { screenLines } from '@src/renderer/src/phone/sessions/terminal-lines'

it('teilt nur die Zeile mit der Schreibmarke, nach Zeichen und auch hinter ihrem Ende', () => {
  expect(screenLines({ lines: ['oben', '> 🙂b'], row: 1, column: 2, interactive: true })).toEqual([
    { before: 'oben', after: '' },
    { before: '> ', cursor: '🙂', after: 'b' }
  ])
  expect(screenLines({ lines: ['>'], row: 0, column: 3, interactive: true })).toEqual([
    { before: '>  ', cursor: ' ', after: '' }
  ])
})
