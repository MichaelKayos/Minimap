/**
 * Das Register der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/19, Kriterium 8): dieselbe Regel wie im Fenster
 * (`registerPlugins`), je Instanz gegen den Kern. Ein Name des Kerns ergibt `name-conflict`, ein Befund von
 * `pluginProblem` `invalid-manifest`; die übrigen stehen eingetragen in der Folge der Eingabe. Wirft nie.
 */
import { describe, expect, it } from 'vitest'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import { corePlugins } from '@src/shared/plugins'
import { registerUserExtensions } from '@src/main/ipc/plugins/user-register'
import { probeManifest } from '@tests/support/user-probe'

const manifest = (id: string, extra: Record<string, unknown> = {}): ExtensionManifest => {
  const read = readManifest(probeManifest(id, extra))
  if ('reason' in read) throw new Error(`manifest:${read.issues.join(',')}`)
  return read.manifest
}

describe('registerUserExtensions (erweiterungen/19)', () => {
  it('trägt ein, was nicht kollidiert; ein Name des Kerns ist name-conflict', () => {
    const register = registerUserExtensions([
      { key: 'inbox', manifest: manifest('inbox') },
      { key: 'zaehler', manifest: manifest('zaehler') }
    ])
    expect(register.failed).toEqual(new Map([['inbox', 'name-conflict']]))
    expect(register.plugins.map(({ id }) => id)).toEqual([...corePlugins.map(({ id }) => id), 'zaehler'])
  })

  it('je Instanz: dieselbe id in den Nutzerdaten und einem Ordner steht beide Male, Nutzerdaten zuerst (Q16)', () => {
    const register = registerUserExtensions([
      { key: 'team', manifest: manifest('team') },
      { key: 'team.f1', manifest: manifest('team') }
    ])
    expect(register.failed.size).toBe(0)
    expect(register.plugins.slice(corePlugins.length).map(({ id }) => id)).toEqual(['team', 'team'])
  })

  it('ein Name, der nicht für die CLI taugt, ist invalid-manifest; wirft nie', () => {
    const odd = { ...manifest('zaehler'), id: 'Zähler' }
    expect(() => registerUserExtensions([{ key: 'Zähler', manifest: odd }])).not.toThrow()
    expect(registerUserExtensions([{ key: 'Zähler', manifest: odd }]).failed).toEqual(
      new Map([['Zähler', 'invalid-manifest']])
    )
  })
})
