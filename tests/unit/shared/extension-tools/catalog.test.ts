import { describe, expect, it } from 'vitest'
import { createExtensionApi, type ExtensionApiClient } from '@src/shared/extension-api/client'
import { describeApi } from '@src/shared/extension-tools/catalog'

/** Eine API ohne Verbindung: Nur ihre Bereiche und Methoden zählen hier. */
const surface = createExtensionApi({} as ExtensionApiClient, { id: 'probe' }, () => () => {}).api

describe('describe_api beschreibt die Fläche für Autoren (erweiterungen/17)', () => {
  const { areas } = describeApi()

  it('nennt jeden Bereich von ExtensionApi mit genau seinen Methoden', () => {
    const expected = Object.entries(surface)
      .filter(([area]) => area !== 'id')
      .map(([area, methods]) => [area, Object.keys(methods as object).toSorted()])
    const described = areas.map(({ area, methods }) => [area, methods.map(({ name }) => name).toSorted()])
    expect(described.toSorted()).toEqual(expected.toSorted())
  })

  it('jede Methode hat Signatur und Gründe, ohne Kanäle des Hosts', () => {
    for (const { methods } of areas)
      for (const { name, signature, reasons } of methods) {
        expect(signature, name).toMatch(new RegExp(`^${name}\\(`))
        expect(new Set(reasons).size, name).toBe(reasons.length)
      }
    const text = JSON.stringify(areas)
    expect(text).not.toMatch(/extension-host\.|extension-api\.|user-extensions\./)
    expect(areas.find(({ area }) => area === 'commands')?.methods[0]?.reasons).toContain('not-allowed')
  })
})
