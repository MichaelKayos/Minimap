import { describe, expect, it } from 'vitest'
import { exitCodeOfPty } from '../../../src/shared/terminal'

describe('Exit-Code aus dem Ende der PTY', () => {
  it('zählt ein Signal wie die Shell, sonst gilt der Code', () => {
    expect(exitCodeOfPty({ kind: 'exited', code: 0, signal: 9, beforeOutput: false, killed: true })).toBe(137)
    expect(exitCodeOfPty({ kind: 'exited', code: 3, beforeOutput: false, killed: false })).toBe(3)
  })

  it('ein Terminal, das nie aufging oder dessen Verbindung abbrach, endet mit 1', () => {
    expect(exitCodeOfPty({ kind: 'host-lost' })).toBe(1)
    expect(exitCodeOfPty({ kind: 'start-timeout' })).toBe(1)
    expect(exitCodeOfPty({ kind: 'open-failed', error: 'EINVAL' })).toBe(1)
  })
})
