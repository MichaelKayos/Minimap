/**
 * Der Code eines Haupt-Teils als `data:`-Modul (erweiterungen/12): geladen werden genau die geprüften Bytes, und
 * `@minimap/extension-api` kommt vom Host (Q14).
 */
import { describe, expect, it } from 'vitest'
import { moduleUrl } from '@src/extension-host/module-url'

describe('Haupt-Teil als Modul-Adresse (erweiterungen/12)', () => {
  it('lädt den Code mit defineExtension vom Host, ohne die Datei neu zu lesen', async () => {
    const code = [
      'import { defineExtension } from "@minimap/extension-api";',
      'import { sep } from "node:path";',
      'export default defineExtension({ name: "probe", sep });'
    ].join('\n')
    const url = moduleUrl(code)
    expect(url).toMatch(/^data:text\/javascript,/)
    expect(decodeURIComponent(url)).not.toContain('from "@minimap/extension-api"')
    const loaded = (await import(/* @vite-ignore */ url)) as { default: { name: string; sep: string } }
    expect(loaded.default).toMatchObject({ name: 'probe', sep: expect.any(String) })
  })
})
