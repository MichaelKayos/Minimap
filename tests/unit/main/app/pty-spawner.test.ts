import { describe, expect, it } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { ptyPortFor } from '../../../../src/main/app/pty-spawner'

describe('Wo node-pty läuft', () => {
  const ports = { windows: fakePtyPort().port, unix: fakePtyPort().port }

  it('unter Windows im Helfer', () => {
    expect(ptyPortFor('win32', ports)).toBe(ports.windows)
  })

  it('unter macOS und Linux im Hauptprozess: kein Helfer', () => {
    expect(ptyPortFor('darwin', ports)).toBe(ports.unix)
    expect(ptyPortFor('linux', ports)).toBe(ports.unix)
  })
})
