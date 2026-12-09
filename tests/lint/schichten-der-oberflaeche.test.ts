// Die Schichten der Oberfläche (technik/143): reine Module importieren weder vue
// noch pinia noch einen Store, ein Store keine Komponente, der Quelltext nichts
// aus tests/. ESLint prüft den Text, als stünde er in der genannten Datei.
import { dirname, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { rendererLayers } from '../../eslint.config.js'
import { eslintWithoutTypes } from './ohne-typen'
import { importPath } from './proben'

const eslint = eslintWithoutTypes()

async function layerFindings(filePath: string, code: string): Promise<string[]> {
  // In einer Komponente steht der Text im Skript.
  const text = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\n${code}</script>\n<template><span /></template>\n`
    : code
  const [result] = await eslint.lintText(text, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'boundaries/dependencies')
    .map((message) => message.message)
}

// Je Schicht eine ausgedachte Datei in dem Ordner, den eine Schicht in eslint.config.js nennt (`rendererLayers`).
const layer = (type: string): string => {
  const found = rendererLayers.find((candidate) => candidate.type === type)
  if (!found) throw new Error(`Die Schicht ${type} gibt es in eslint.config.js nicht mehr.`)
  return found.pattern
}
const entry = layer('renderer-entry')
const pure = `${layer('renderer-pure')}/probe/probe.ts`
const store = `${layer('renderer-store')}/probe.ts`
const composable = `${layer('renderer-composable')}/use-probe.ts`
const component = `${layer('renderer-component')}/Probe.vue`

/** Ein Importpfad zu einer Datei, die es gibt, in dem Ordner der Schicht. */
const into = (from: string, type: string, name = '*'): string =>
  importPath(from, `${layer(type)}/**/${name}.${type === 'renderer-component' ? 'vue' : 'ts'}`)

describe('Schichten der Oberfläche (technik/143)', { timeout: 30_000 }, () => {
  it('verbietet einem reinen Modul vue, pinia und einen Store', async () => {
    expect(await layerFindings(pure, "import { ref } from 'vue'\nexport const x = ref(1)\n")).toEqual([
      expect.stringMatching(/weder vue noch pinia/)
    ])
    expect(await layerFindings(pure, "import { defineStore } from 'pinia'\nexport const x = defineStore\n")).toEqual([
      expect.stringMatching(/weder vue noch pinia/)
    ])
    expect(
      await layerFindings(
        pure,
        `import { useSessionsStore } from '${into(pure, 'renderer-store')}'\nexport const x = useSessionsStore\n`
      )
    ).toEqual([expect.stringMatching(/keinen Store/)])
  })

  it('gilt auch in Unterordnern, die keine Schicht sind', async () => {
    const found = await layerFindings(
      `${layer('renderer-pure')}/search/probe.ts`,
      "import { ref } from 'vue'\nexport const x = ref(1)\n"
    )
    expect(found).toEqual([expect.stringMatching(/weder vue noch pinia/)])
  })

  it('lässt Store, Composable und Komponente vue, pinia und Stores benutzen', async () => {
    for (const file of [store, composable, component]) {
      const code = `import { ref } from 'vue'\nimport { defineStore } from 'pinia'\nimport { useViewStore } from '${into(file, 'renderer-store')}'\nexport const x = [ref, defineStore, useViewStore]\n`
      expect(await layerFindings(file, code)).toEqual([])
    }
  })

  it('lässt den Einstieg vue und pinia benutzen, nur ihn (technik/158)', async () => {
    const code =
      "import { createApp } from 'vue'\nimport { createPinia } from 'pinia'\nexport const x = [createApp, createPinia]\n"
    expect(await layerFindings(entry, code)).toEqual([])
    expect(await layerFindings(pure, code)).toEqual([
      expect.stringMatching(/weder vue noch pinia/),
      expect.stringMatching(/weder vue noch pinia/)
    ])
  })

  it('lässt niemanden den Einstieg importieren', async () => {
    for (const file of [pure, store, composable, component]) {
      const path = relative(dirname(file), entry).split('\\').join('/').replace(/\.ts$/, '')
      const target = path.startsWith('.') ? path : `./${path}`
      const found = await layerFindings(file, `import '${target}'\n`)
      expect([file, found]).toEqual([file, [expect.stringMatching(/Niemand importiert den Einstieg/)]])
    }
  })

  it('verbietet einem Store eine Komponente', async () => {
    const found = await layerFindings(
      store,
      `import AppIcon from '${into(store, 'renderer-component')}'\nexport const x = AppIcon\n`
    )
    expect(found).toEqual([expect.stringMatching(/Store importiert keine Komponente/)])
  })

  it('verbietet dem Quelltext Importe aus tests/', async () => {
    for (const file of [pure, store, composable, component]) {
      const builders = relative(dirname(file), 'tests/unit/builders').split('\\').join('/')
      const found = await layerFindings(file, `import { snapshot } from '${builders}'\nexport const x = snapshot\n`)
      expect([file, found]).toEqual([file, [expect.stringMatching(/nichts aus tests\//)]])
    }
  })

  it('lässt Tests Quelltext und Testhilfen importieren', async () => {
    const test = 'tests/unit/renderer/src/components/probe.test.ts'
    const builders = relative(dirname(test), 'tests/unit/builders').split('\\').join('/')
    const code = `import { ref } from 'vue'\nimport { useViewStore } from '${into(test, 'renderer-store')}'\nimport { snapshot } from '${builders}'\nexport const x = [ref, useViewStore, snapshot]\n`
    expect(await layerFindings(test, code)).toEqual([])
  })
})
