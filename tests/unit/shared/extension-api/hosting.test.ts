/**
 * Renderer-Bündel über das eigene Protokoll (erweiterungen/10, Q14): Adressen `minimap-extension://<id>/<datei>`,
 * gemeinsame Bibliotheken vom Host statt aus dem Bündel.
 */
import { describe, expect, it } from 'vitest'
import {
  EXTENSION_SCHEME,
  extensionUrl,
  hostedImports,
  SHARED_EXPORTS,
  SHARED_MODULES,
  sharedModuleSource,
  targetOf
} from '@src/shared/extension-api/hosting'

describe('Adressen der Erweiterungsdateien', () => {
  it('Adresse und Ziel gehören zusammen', () => {
    const url = extensionUrl('zaehler', 'dist/renderer.js')
    expect(url).toBe(`${EXTENSION_SCHEME}://zaehler/dist/renderer.js`)
    expect(targetOf(url)).toEqual({ kind: 'file', id: 'zaehler', entry: 'dist/renderer.js' })
  })

  it('eine Erweiterung aus einem vertrauten Ordner trägt die Umgebung im Namen (erweiterungen/11)', () => {
    const url = extensionUrl('team', 'dist/renderer.js', 'f2')
    expect(url).toBe(`${EXTENSION_SCHEME}://team.f2/dist/renderer.js`)
    expect(targetOf(url)).toEqual({ kind: 'file', id: 'team', scope: 'f2', entry: 'dist/renderer.js' })
    // Relative Importe im Bündel bleiben in derselben Umgebung.
    expect(targetOf(new URL('./chunk.js', url).href)).toEqual({
      kind: 'file',
      id: 'team',
      scope: 'f2',
      entry: 'dist/chunk.js'
    })
    for (const host of ['team.', 'team.F2', 'team.f2.x', '.f2'])
      expect(targetOf(`${EXTENSION_SCHEME}://${host}/a.js`), host).toBeUndefined()
  })

  it('die gemeinsamen Module stehen unter dem Namen host', () => {
    expect(targetOf(`${EXTENSION_SCHEME}://host/vue.js`)).toEqual({ kind: 'shared', name: 'vue' })
    expect(targetOf(`${EXTENSION_SCHEME}://host/extension-api.js`)).toEqual({
      kind: 'shared',
      name: '@minimap/extension-api'
    })
    expect(targetOf(`${EXTENSION_SCHEME}://host/fs.js`)).toBeUndefined()
  })

  it('`..` bleibt im Ordner der Erweiterung, auch kodiert', () => {
    for (const url of [
      `${EXTENSION_SCHEME}://zaehler/../geheim.js`,
      `${EXTENSION_SCHEME}://zaehler/dist/%2e%2e/%2e%2e/geheim.js`
    ])
      expect(targetOf(url)).toEqual({ kind: 'file', id: 'zaehler', entry: 'geheim.js' })
  })

  it.each([
    'app://minimap/index.html',
    `${EXTENSION_SCHEME}://zaehler/`,
    `${EXTENSION_SCHEME}://zaehler/dist%5c..%5cgeheim.js`,
    `${EXTENSION_SCHEME}://Zaehler/dist/renderer.js`,
    `${EXTENSION_SCHEME}://zaehler/dist/%00.js`,
    'kein Ort'
  ])('kein Ziel: %s', (url) => {
    expect(targetOf(url)).toBeUndefined()
  })
})

describe('hostedImports (Q14)', () => {
  it('vue, pinia und die API kommen vom Host, andere Importe bleiben', () => {
    const code = [
      'import { h, ref } from "vue";',
      "import { defineStore } from 'pinia';",
      'import { defineExtension } from "@minimap/extension-api";',
      'import { openTickets } from "./count-abc.js";',
      'export * from "vue";',
      'const later = () => import("pinia");',
      'import "vue";'
    ].join('\n')
    expect(hostedImports(code).split('\n')).toEqual([
      `import { h, ref } from "${EXTENSION_SCHEME}://host/vue.js";`,
      `import { defineStore } from "${EXTENSION_SCHEME}://host/pinia.js";`,
      `import { defineExtension } from "${EXTENSION_SCHEME}://host/extension-api.js";`,
      'import { openTickets } from "./count-abc.js";',
      `export * from "${EXTENSION_SCHEME}://host/vue.js";`,
      `const later = () => import("${EXTENSION_SCHEME}://host/pinia.js");`,
      `import "${EXTENSION_SCHEME}://host/vue.js";`
    ])
  })

  it('ein Modul namens vue-router bleibt, was es ist', () => {
    expect(hostedImports('import x from "vue-router";')).toBe('import x from "vue-router";')
  })
})

describe('gemeinsame Module', () => {
  it('die Namen sind die der Bibliotheken des Hosts: Erweiterungen folgen seiner Vue-Version', async () => {
    const own = (module: object) =>
      Object.keys(module)
        .filter((name) => /^[A-Za-z_$][\w$]*$/.test(name) && name !== 'default' && name !== '__esModule')
        .toSorted()
    expect(SHARED_EXPORTS.vue).toEqual(own(await import('vue')))
    expect(SHARED_EXPORTS.pinia).toEqual(own(await import('pinia')))
  })

  it('das Modul gibt die Exporte des Hosts weiter', async () => {
    const key = Symbol.for('minimap.shared')
    const shared = globalThis as unknown as Record<symbol, unknown>
    shared[key] = { '@minimap/extension-api': { defineExtension: (x: unknown) => x } }
    const source = sharedModuleSource('@minimap/extension-api')
    const module = (await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(source)}`)) as {
      defineExtension(x: unknown): unknown
    }
    expect(module.defineExtension(1)).toBe(1)
    delete shared[key]
  })

  it('jedes gemeinsame Modul hat eine Datei unter host', () => {
    expect(Object.keys(SHARED_MODULES).toSorted()).toEqual(['@minimap/extension-api', 'pinia', 'vue'])
  })
})
