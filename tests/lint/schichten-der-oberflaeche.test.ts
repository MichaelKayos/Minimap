// Die Schichten der Oberfläche (technik/143): reine Module importieren weder vue
// noch pinia noch einen Store, ein Store keine Komponente, der Quelltext nichts
// aus tests/. ESLint prüft den Text, als stünde er in der genannten Datei.
import { existsSync } from 'node:fs'
import { dirname, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

/** Eine Datei, die es gibt: Die Prüfung ginge sonst an einem ausgedachten Pfad vorbei. */
function real(path: string): string {
  if (!existsSync(path)) throw new Error(`${path} gibt es nicht mehr. Der Test braucht eine echte Datei.`)
  return path
}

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

// Ein reines Modul, das es gibt und das heute ohne Befund ist.
const entry = real('src/renderer/src/main.ts')
const pure = real('src/renderer/src/sessions/session-picker.ts')
const store = real('src/renderer/src/stores/sessions.ts')
const composable = real('src/renderer/src/composables/use-view-history.ts')
const component = real('src/renderer/src/components/frame/AppIcon.vue')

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
        "import { useSessionsStore } from '../stores/sessions'\nexport const x = useSessionsStore\n"
      )
    ).toEqual([expect.stringMatching(/keinen Store/)])
  })

  it('gilt auch in Unterordnern, die keine Schicht sind', async () => {
    const found = await layerFindings(
      real('src/renderer/src/search/file-search-logic.ts'),
      "import { ref } from 'vue'\nexport const x = ref(1)\n"
    )
    expect(found).toEqual([expect.stringMatching(/weder vue noch pinia/)])
  })

  it('lässt Store, Composable und Komponente vue, pinia und Stores benutzen', async () => {
    const code =
      "import { ref } from 'vue'\nimport { defineStore } from 'pinia'\nimport { useViewStore } from '../stores/view'\nexport const x = [ref, defineStore, useViewStore]\n"
    for (const file of [store, composable, component]) expect(await layerFindings(file, code)).toEqual([])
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
      "import AppIcon from '../components/frame/AppIcon.vue'\nexport const x = AppIcon\n"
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
    const test = real('tests/unit/renderer/src/components/workflow/test-support.ts')
    const code =
      "import { ref } from 'vue'\nimport { useViewStore } from '../../../../../../src/renderer/src/stores/view'\nimport { snapshot } from '../../../../builders'\nexport const x = [ref, useViewStore, snapshot]\n"
    expect(await layerFindings(test, code)).toEqual([])
  })
})
