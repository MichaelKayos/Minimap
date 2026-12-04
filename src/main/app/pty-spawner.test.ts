import { describe, expect, it } from 'vitest'
import type { TerminalSpawner } from '../terminals'
import { ptySpawnerFor } from './pty-spawner'

describe('Wo node-pty läuft', () => {
  const helper = (() => { throw new Error('nicht aufrufen') }) as unknown as TerminalSpawner

  it('unter Windows im Helfer', () => {
    expect(ptySpawnerFor('win32', helper)).toBe(helper)
  })

  it('unter macOS weiter im Hauptprozess: kein Helfer', () => {
    expect(ptySpawnerFor('darwin', helper)).toBeUndefined()
  })
})
