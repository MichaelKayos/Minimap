/**
 * Kollisionen der Kürzel von Nutzer-Erweiterungen (erweiterungen/28, Entscheidung 5): Der Kern gewinnt (Register,
 * Katalog, Rollen von Electron, Strg+Buchstabe außer unter macOS), dann die frühere Erweiterung der Folge.
 */
import { describe, expect, it } from 'vitest'
import { manifestToPlugin } from '@src/shared/plugins/manifest-to-plugin'
import { coreAccelerators, normalAccelerator, userKeys } from '@src/shared/plugins/user-keys'
import type { ExtensionManifest } from '@src/shared/extension-api/manifest'
import type { KeySpec } from '@src/shared/command-keys'

/** Eine Nutzer-Erweiterung mit einem Befehl `befehl` auf `keys`. */
const withKey = (id: string, keys: KeySpec) =>
  manifestToPlugin({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    contributes: {
      commands: { befehl: { title: 'go', keys, overview: { area: 'general' } } },
      pages: {},
      paneKinds: {},
      ribbonAreas: {}
    },
    uses: [],
    capabilities: [],
    settings: {},
    events: {},
    activation: { events: [] },
    intercepts: {},
    messages: { en: { go: 'Go' } }
  } as ExtensionManifest)

describe('normalAccelerator', () => {
  it('löst Mod je System auf, sortiert die Zusatztasten und schreibt den Buchstaben groß', () => {
    expect(normalAccelerator('Mod+Shift+Alt+k', 'linux')).toBe('Control+Alt+Shift+K')
    expect(normalAccelerator('Mod+Shift+Alt+k', 'darwin')).toBe('Command+Alt+Shift+K')
    expect(normalAccelerator({ darwin: 'Command+J', other: 'Alt+Control+J' }, 'win32')).toBe('Control+Alt+J')
  })
})

describe('userKeys (erweiterungen/28)', () => {
  it('der Kern gewinnt: Register, Katalog und Rollen von Electron', () => {
    const core = coreAccelerators('linux')
    expect(core.has('Control+Shift+P')).toBe(true)
    expect(core.has('Control+W')).toBe(true)
    expect(core.has('Control+C')).toBe(true)
    const { applied, taken } = userKeys('linux', [withKey('a', 'Mod+Shift+P'), withKey('b', 'Mod+C')])
    expect(applied.size).toBe(0)
    expect(taken.get('a')).toEqual([{ command: 'a.befehl', keys: 'Mod+Shift+P', by: 'core' }])
    expect(taken.get('b')?.[0]?.by).toBe('core')
  })

  it('Strg+Buchstabe gehört außer unter macOS dem Terminal', () => {
    expect(userKeys('linux', [withKey('a', 'Control+Q')]).taken.get('a')?.[0]?.by).toBe('core')
    expect(userKeys('darwin', [withKey('a', 'Control+Q')]).applied.get('a.befehl')).toBe('Control+Q')
  })

  it('dann die frühere der Folge; eine abgeschaltete (nicht in running) sperrt nichts', () => {
    const first = withKey('nutzer', 'Mod+Alt+K')
    const later = withKey('ordner', 'Mod+Alt+k')
    const both = userKeys('linux', [first, later])
    expect(both.applied).toEqual(new Map([['nutzer.befehl', 'Mod+Alt+K']]))
    expect(both.taken.get('ordner')).toEqual([{ command: 'ordner.befehl', keys: 'Mod+Alt+k', by: 'nutzer' }])
    expect(userKeys('linux', [later]).applied).toEqual(new Map([['ordner.befehl', 'Mod+Alt+k']]))
  })

  it('je System: { darwin, other } trifft nur auf seinem System', () => {
    const split = withKey('a', { darwin: 'Command+Alt+K', other: 'Control+Shift+P' })
    expect(userKeys('darwin', [split]).applied.has('a.befehl')).toBe(true)
    expect(userKeys('linux', [split]).taken.get('a')?.[0]?.by).toBe('core')
  })

  it('wirft nie, auch ohne laufende', () => {
    expect(() => userKeys('win32', [])).not.toThrow()
  })
})
