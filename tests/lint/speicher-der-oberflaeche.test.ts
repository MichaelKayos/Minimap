// Die Oberfläche merkt nichts im Speicher des Webview (technik/144): localStorage,
// sessionStorage und indexedDB sind in src/renderer verboten, auch über window,
// globalThis oder self. Der Zustand geht über api.* in die App-Daten.
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

async function storageUses(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-globals' && /Speicher des Webview/.test(message.message))
    .map((message) => message.message)
}

const renderer = 'src/renderer/src/components/Probe.ts'

// Zeitlimit über der Vorgabe (5 s): Der erste Fall baut die ESLint-Konfiguration
// kalt auf (rund 0,6 s allein, unter Last mehr); die Fälle danach sind kurz
// (technik/152).
describe('Kein Speicher des Webview in der Oberfläche (technik/144)', { timeout: 30_000 }, () => {
  it.each([
    "localStorage.getItem('a')",
    "sessionStorage.setItem('a', 'b')",
    "indexedDB.open('a')",
    "window.localStorage.getItem('a')",
    'globalThis.sessionStorage.clear()',
    "self.indexedDB.open('a')"
  ])('meldet %s in src/renderer', async (code) => {
    expect(await storageUses(renderer, `export const x = ${code}\n`)).toHaveLength(1)
  })

  it('lässt die App-Daten über api durch und gilt nur für die Oberfläche', async () => {
    expect(await storageUses(renderer, 'export const x = api.app.sidebarTabs()\n')).toEqual([])
    expect(await storageUses('src/main/probe.ts', "export const x = localStorage.getItem('a')\n")).toEqual([])
  })

  it('steht in der Oberfläche kein Aufruf mehr', async () => {
    const files = ['src/renderer/src/components/frame/SidePanel.vue', 'src/renderer/src/stores/sidebar.ts']
    // Ein Aufruf für alle Dateien statt einer je Datei.
    const results = await eslint.lintFiles(files)
    const found = results
      .flatMap((result) => result.messages)
      .filter((message) => /Speicher des Webview/.test(message.message))
    expect(found).toEqual([])
  })
})
