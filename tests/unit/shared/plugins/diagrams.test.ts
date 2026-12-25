import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { corePluginsWithContract } from '@src/shared/plugins/contracts'
import { diagramsPlugin } from '@src/shared/plugins/diagrams'
import { contractOf, paneKindOf } from '@src/shared/plugins/registry'

describe('Diagramme als Kern-Erweiterung (agent-driven-interactions/74)', () => {
  it('steht in den Listen, abschaltbar, mit Namen und Texten aus ihrem Eintrag', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('diagrams')
    expect(diagramsPlugin).not.toHaveProperty('switch')
    expect(messagesFor('de').diagramView.title).toBe('Diagramme')
    expect(messagesFor('en').diagramView.title).toBe('Diagrams')
  })

  it('hat keinen eigenen Vertrag', () => {
    expect(contractOf(corePluginsWithContract)).not.toHaveProperty('diagrams')
  })

  it('zeigt nur Dateien auf `.diagrams.json`, solange sie läuft', () => {
    expect(paneKindOf(corePlugins, 'minimap.diagrams.json')).toEqual({ plugin: 'diagrams', kind: 'diagrams' })
    expect(paneKindOf(corePlugins, 'package.json')).toBeUndefined()
    const others = corePlugins.filter(({ id }) => id !== 'diagrams')
    expect(paneKindOf(others, 'minimap.diagrams.json')).toBeUndefined()
  })

  it('lädt den Zeichner nicht mit den Daten', () => {
    const source = readFileSync('src/shared/plugins/diagrams/index.ts', 'utf8')
    expect(source).not.toMatch(/from '[^']*shared\/diagrams|from '\.\.\/\.\.\/diagrams/)
  })
})
