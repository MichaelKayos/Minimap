// Die Oberfläche merkt nichts im Speicher des Webview (user-interface/07): localStorage,
// sessionStorage und indexedDB sind in src/renderer verboten, auch über window,
// globalThis oder self. Der Zustand geht über api.* in die App-Daten.
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

const eslint = eslintWithoutTypes()

async function storageUses(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-globals' && /Speicher des Webview/.test(message.message))
    .map((message) => message.message)
}

const renderer = probe.renderer

// Zeitlimit über der Vorgabe (5 s): Der erste Fall baut die ESLint-Konfiguration
// kalt auf (rund 0,6 s allein, unter Last mehr); die Fälle danach sind kurz
// (testing/24).
describe('Kein Speicher des Webview in der Oberfläche (user-interface/07)', { timeout: 30_000 }, () => {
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

  it('erlaubt ihn auf der Handyseite nur für den Zugang und die Stelle (remote-control/03, 18)', async () => {
    const code = "export const x = localStorage.getItem('a')\n"
    expect(await storageUses('src/renderer/src/phone/token-store.ts', code)).toEqual([])
    expect(await storageUses('src/renderer/src/phone/place-store.ts', code)).toEqual([])
    expect(await storageUses('src/renderer/src/phone/route.ts', code)).toHaveLength(1)
  })

  it('lässt die App-Daten über api durch und gilt nur für die Oberfläche', async () => {
    expect(await storageUses(renderer, 'export const x = api.app.sidebarTabs()\n')).toEqual([])
    expect(await storageUses(probe.mainRoot, "export const x = localStorage.getItem('a')\n")).toEqual([])
  })
})
