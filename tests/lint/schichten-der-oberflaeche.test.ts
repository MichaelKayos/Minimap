// Die Schichten der Oberfläche (architecture/78): Reine Module importieren weder vue noch pinia; das ist eine Liste
// erlaubter Module (`allowedModules.vue` in eslint.config.js), ESLint prüft den Text, als stünde er in einer
// ausgedachten Datei des Ordners. Die Richtungen zwischen den Schichten (kein Store im reinen Modul, kein
// Import des Einstiegs, kein tests/ im Quelltext) prüft fallow: richtungen.test.ts.
import { describe, expect, it } from 'vitest'
import { allowedModules } from '../../eslint.config.js'
import { eslintWithoutTypes } from './ohne-typen'
import { probe, source } from './proben'

const eslint = eslintWithoutTypes()

async function layerFindings(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(source(filePath, code), { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-imports')
    .map((message) => message.message)
}

// Ausgedachte Dateien in den Ordnern, die die Zeile `vue` nennt: `in` sind die reinen Module, `allowed` die Schichten.
const row = allowedModules.vue
if (!row.in?.[0] || !row.allowed) throw new Error('Die Zeile vue fehlt in allowedModules (eslint.config.js).')
const [entry, ...layers] = [...row.allowed].sort((a, b) => Number(b.endsWith('.ts')) - Number(a.endsWith('.ts')))
const pure = row.in[0].replace('**/*.ts', 'probe/probe.ts')
const [store, composable, component] = ['stores', 'composables', 'components'].map((name) => {
  const folder = layers.find((glob) => glob.includes(`/${name}/`))
  if (!folder) throw new Error(`Die Schicht ${name} fehlt in allowedModules.vue.`)
  return folder.replace('**/*.vue', 'Probe.vue').replace('**', 'use-probe.ts')
})
// Komponente ist nur eine .vue-Datei; ein .ts unter components/ ist ein reines Modul (architecture/109).
const componentTs = probe.componentTs
const vueOrPinia = expect.stringMatching(/weder vue noch pinia/)

describe('Schichten der Oberfläche (architecture/78)', { timeout: 30_000 }, () => {
  it('verbietet einem reinen Modul vue und pinia, auch als Typ', async () => {
    expect(await layerFindings(pure, "import { ref } from 'vue'\nexport const x = ref(1)")).toEqual([vueOrPinia])
    expect(await layerFindings(pure, "import { defineStore } from 'pinia'\nexport const x = defineStore")).toEqual([
      vueOrPinia
    ])
    expect(await layerFindings(pure, "import type { Ref } from 'vue'\nexport type X = Ref<number>")).toEqual([
      vueOrPinia
    ])
  })

  it('gilt auch in Unterordnern, die keine Schicht sind', async () => {
    const found = await layerFindings(
      pure.replace('probe/', 'search/'),
      "import { ref } from 'vue'\nexport const x = ref(1)"
    )
    expect(found).toEqual([vueOrPinia])
  })

  it('behandelt ein .ts unter components/ als reines Modul (architecture/109)', async () => {
    expect(await layerFindings(componentTs, "import { ref } from 'vue'\nexport const x = ref(1)")).toEqual([vueOrPinia])
  })

  it('lässt Store, Composable und Komponente vue und pinia benutzen', async () => {
    for (const file of [store!, composable!, component!]) {
      const code = "import { ref } from 'vue'\nimport { defineStore } from 'pinia'\nexport const x = [ref, defineStore]"
      expect([file, await layerFindings(file, code)]).toEqual([file, []])
    }
  })

  it('lässt den Einstieg vue und pinia benutzen, nur ihn (architecture/86)', async () => {
    const code =
      "import { createApp } from 'vue'\nimport { createPinia } from 'pinia'\nexport const x = [createApp, createPinia]"
    expect(await layerFindings(entry!, code)).toEqual([])
    expect(await layerFindings(pure, code)).toEqual([vueOrPinia, vueOrPinia])
  })

  it('lässt Tests der Oberfläche vue benutzen', async () => {
    const test = 'tests/unit/renderer/src/canvas/probe.test.ts'
    expect(await layerFindings(test, "import { ref } from 'vue'\nexport const x = ref(1)")).toEqual([])
  })
})
