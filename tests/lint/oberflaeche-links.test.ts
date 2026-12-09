// Links in Vorlagen von .vue öffnen im Hauptprozess keinen Tab: Die App lässt
// kein Fenster zu (windows.ts, `setWindowOpenHandler`), `target="_blank"` tut
// also nichts. Links gehen über `api.app.openExternal` (app-rahmen/33).
import { readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

/** Die Befunde einer Vorlage, nur die Regel für `target`. */
async function targetFindings(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'vue/no-restricted-static-attribute')
    .map((message) => message.message)
}

function vueFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

// Zeitlimit über der Vorgabe (5 s): Der letzte Fall lintet alle Vorlagen unter
// src/renderer in einem Aufruf (allein rund 3 s), und ESLint startet je Datei kalt.
// Das Limit lässt Platz für einen Lauf neben anderen (technik/152).
describe('Links in der Oberfläche (app-rahmen/33)', { timeout: 30_000 }, () => {
  it('meldet target="_blank" in einer .vue-Datei', async () => {
    const found = await targetFindings(
      'src/renderer/src/components/Probe.vue',
      '<template>\n  <a href="https://example.org" target="_blank">Hilfe</a>\n</template>\n'
    )

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/openExternal/)
  })

  it('lässt andere Attribute und Vorlagen ohne target="_blank" durch', async () => {
    const found = await targetFindings(
      'src/renderer/src/components/Probe.vue',
      '<template>\n  <a href="https://example.org" rel="noreferrer">Hilfe</a>\n</template>\n'
    )

    expect(found).toEqual([])
  })

  it('hat keine Vorlage in src/renderer mit target="_blank"', async () => {
    const root = process.cwd()
    // Eine ESLint-Instanz (oben) und ein Aufruf für alle Vorlagen statt einer je Datei.
    const files = vueFiles(join(root, 'src/renderer'))
    const results = await eslint.lintFiles(files)
    const offending = results
      .filter((result) => result.messages.some((message) => message.ruleId === 'vue/no-restricted-static-attribute'))
      .map((result) => relative(root, result.filePath).split(sep).join('/'))

    expect(offending).toEqual([])
  })
})
