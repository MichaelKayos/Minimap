// Am Fenster nur über die Helfer: Tasten über `useWindowKey` (user-interface/03), es fragt den Stapel der
// Overlays, damit Esc nur das oberste schließt; jeder andere Zuhörer an `window` und `document` und
// `setInterval` über `useDomEvent`/`useInterval` (architecture/100), sie melden sich mit dem Besitzer ab.
import { describe, expect, it } from 'vitest'
import { domEventFile, windowKeyFile } from '../../eslint.config.js'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

const eslint = eslintWithoutTypes()

async function windowEvents(filePath: string, code: string): Promise<number> {
  const source = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\n${code}\n</script>\n<template><span /></template>\n`
    : `${code}\n`
  const [result] = await eslint.lintText(source, { filePath })
  return (result?.messages ?? []).filter(
    (message) => message.ruleId === 'no-restricted-syntax' && /useDomEvent/.test(message.message)
  ).length
}

const handler = 'const on = (event: Event): void => void event'
const places = [
  probe.vue,
  'src/renderer/src/workflow/probe.ts',
  'src/renderer/src/composables/use-probe.ts',
  'src/renderer/src/stores/probe.ts',
  'src/renderer/src/probe.ts'
]

describe(
  'Am Fenster nur über useWindowKey, useDomEvent und useInterval (user-interface/03, architecture/100)',
  { timeout: 30_000 },
  () => {
    it.each([
      "window.addEventListener('keydown', on)",
      "window.addEventListener('keydown', on, true)",
      "window.addEventListener('keyup', on, true)",
      "document.addEventListener('keydown', on)",
      "globalThis.addEventListener('keypress', on)",
      "addEventListener('keydown', on)",
      "window.addEventListener('pointerdown', on, true)",
      "window.addEventListener('resize', on)",
      "document.addEventListener('pointerdown', on, { capture: true })",
      'setInterval(on, 200)',
      'window.setInterval(on, 200)'
    ])('meldet %s in Komponente, Composable und Store', async (call) => {
      for (const file of places) {
        expect([file, await windowEvents(file, `${handler}\n${call}`)]).toEqual([file, 1])
      }
    })

    it('lässt Elemente, einmalige Zuhörer, die Helfer selbst und den Hauptprozess durch', async () => {
      const component = probe.vue
      expect(await windowEvents(component, `${handler}\ndocument.body.addEventListener('keydown', on)`)).toBe(0)
      expect(await windowEvents(component, `${handler}\ndocument.addEventListener('close', on, { once: true })`)).toBe(
        0
      )
      expect(await windowEvents(windowKeyFile, `${handler}\nwindow.addEventListener('keydown', on)`)).toBe(0)
      expect(await windowEvents(domEventFile, `${handler}\nwindow.addEventListener('resize', on)`)).toBe(0)
      expect(await windowEvents(domEventFile, `${handler}\nsetInterval(on, 200)`)).toBe(0)
      expect(await windowEvents(probe.mainRoot, `${handler}\nwindow.addEventListener('keydown', on)`)).toBe(0)
    })
  }
)
