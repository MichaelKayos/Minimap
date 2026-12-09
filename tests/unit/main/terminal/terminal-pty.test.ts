import { expect, it } from 'vitest'
import { ptyEnvironment } from '../../../../src/main/terminal/terminal-pty'

it('lässt nicht gesetzte Variablen weg', () => {
  expect(ptyEnvironment({ A: '1', B: undefined, C: '' })).toEqual({ A: '1', C: '' })
})
