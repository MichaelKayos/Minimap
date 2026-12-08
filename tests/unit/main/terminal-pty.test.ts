import { describe, expect, it } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../../../src/shared/terminal'
import { exitCodeOfPty, ptyEnvironment } from '../../../src/main/terminal-pty'

describe('Exit-Code aus dem Ende der PTY', () => {
  it('zählt ein Signal wie die Shell, sonst gilt der Code', () => {
    expect(exitCodeOfPty({ kind: 'exited', code: 0, signal: 9, beforeOutput: false, killed: true })).toBe(137)
    expect(exitCodeOfPty({ kind: 'exited', code: 3, beforeOutput: false, killed: false })).toBe(3)
  })

  it('eine verlorene Verbindung behält ihren eigenen Code, ein Terminal, das nie aufging, endet mit 1', () => {
    expect(exitCodeOfPty({ kind: 'host-lost' })).toBe(CONNECTION_LOST_EXIT_CODE)
    expect(exitCodeOfPty({ kind: 'start-timeout' })).toBe(1)
    expect(exitCodeOfPty({ kind: 'open-failed', error: 'EINVAL' })).toBe(1)
  })
})

it('lässt nicht gesetzte Variablen weg', () => {
  expect(ptyEnvironment({ A: '1', B: undefined, C: '' })).toEqual({ A: '1', C: '' })
})
