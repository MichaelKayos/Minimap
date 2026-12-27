// ADR 0048: der Sandbox-Ordner des Standardprofils je System, nie im Temp-Ordner.
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMacPlatform } from '@src/main/adapters/platform/darwin'
import { createLinuxPlatform } from '@src/main/adapters/platform/linux'
import { createWindowsPlatform } from '@src/main/adapters/platform/win32'

const home = homedir()

beforeEach(() => {
  for (const name of ['APPDATA', 'LOCALAPPDATA', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME']) vi.stubEnv(name, undefined)
})
afterEach(() => vi.unstubAllEnvs())

describe('Ordner des Standardprofils', () => {
  it('Windows: lokal, nicht im Roaming-Profil', () => {
    expect(createWindowsPlatform().defaultProfileDirs()).toEqual({
      userData: join(home, 'AppData', 'Roaming', 'Minimap'),
      sandboxes: join(home, 'AppData', 'Local', 'Minimap', 'Sandboxes')
    })
    vi.stubEnv('LOCALAPPDATA', join(home, 'lokal'))
    expect(createWindowsPlatform().defaultProfileDirs().sandboxes).toBe(join(home, 'lokal', 'Minimap', 'Sandboxes'))
  })

  it('macOS: unter Application Support', () => {
    const userData = join(home, 'Library', 'Application Support', 'Minimap')
    expect(createMacPlatform().defaultProfileDirs()).toEqual({ userData, sandboxes: join(userData, 'Sandboxes') })
  })

  it('Linux: unter ~/.local/share oder XDG_DATA_HOME', () => {
    expect(createLinuxPlatform().defaultProfileDirs()).toEqual({
      userData: join(home, '.config', 'Minimap'),
      sandboxes: join(home, '.local', 'share', 'minimap', 'sandboxes')
    })
    vi.stubEnv('XDG_DATA_HOME', join(home, 'daten'))
    vi.stubEnv('XDG_CONFIG_HOME', join(home, 'konfig'))
    expect(createLinuxPlatform().defaultProfileDirs()).toEqual({
      userData: join(home, 'konfig', 'Minimap'),
      sandboxes: join(home, 'daten', 'minimap', 'sandboxes')
    })
  })

  it('liegt auf keinem System im Temp-Ordner', () => {
    for (const platform of [createWindowsPlatform(), createMacPlatform(), createLinuxPlatform()])
      expect(platform.defaultProfileDirs().sandboxes.startsWith(tmpdir())).toBe(false)
  })
})
