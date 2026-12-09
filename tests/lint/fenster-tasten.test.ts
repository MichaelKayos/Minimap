// Tasten am Fenster nur über `useWindowKey` (technik/137): Es fragt den Stapel der
// Overlays, damit Esc nur das oberste schließt. Ein eigenes
// `window.addEventListener('keydown', …)` in der Oberfläche meldet ESLint.
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

async function windowKeys(filePath: string, code: string): Promise<number> {
  const source = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\n${code}\n</script>\n<template><span /></template>\n`
    : `${code}\n`
  const [result] = await eslint.lintText(source, { filePath })
  return (result?.messages ?? []).filter(
    (message) => message.ruleId === 'no-restricted-syntax' && /useWindowKey/.test(message.message)
  ).length
}

const handler = 'const on = (event: KeyboardEvent): void => void event'

describe('Tasten am Fenster nur über useWindowKey (technik/137)', { timeout: 30_000 }, () => {
  it.each([
    "window.addEventListener('keydown', on)",
    "window.addEventListener('keydown', on, true)",
    "window.addEventListener('keyup', on, true)",
    "document.addEventListener('keydown', on)",
    "globalThis.addEventListener('keypress', on)",
    "addEventListener('keydown', on)"
  ])('meldet %s in Komponente, Composable und Store', async (call) => {
    for (const file of [
      'src/renderer/src/components/Probe.vue',
      'src/renderer/src/components/workflow/probe.ts',
      'src/renderer/src/composables/use-probe.ts',
      'src/renderer/src/stores/probe.ts',
      'src/renderer/src/probe.ts'
    ]) {
      expect([file, await windowKeys(file, `${handler}\n${call}`)]).toEqual([file, 1])
    }
  })

  it('lässt Tasten an einem Element, andere Ereignisse am Fenster und useWindowKey selbst durch', async () => {
    const component = 'src/renderer/src/components/Probe.vue'
    expect(await windowKeys(component, `${handler}\ndocument.body.addEventListener('keydown', on)`)).toBe(0)
    expect(await windowKeys(component, "window.addEventListener('pointerdown', () => undefined, true)")).toBe(0)
    expect(
      await windowKeys(
        'src/renderer/src/composables/use-window-key.ts',
        `${handler}\nwindow.addEventListener('keydown', on)`
      )
    ).toBe(0)
    expect(await windowKeys('src/main/probe.ts', `${handler}\nwindow.addEventListener('keydown', on)`)).toBe(0)
  })

  it('steht in den früheren Zuhörern keiner mehr', async () => {
    const files = [
      'src/renderer/src/components/explorer/FilePreview.vue',
      'src/renderer/src/components/explorer/ReadingView.vue',
      'src/renderer/src/components/frame/EnvironmentView.vue',
      'src/renderer/src/components/frame/TitleBar.vue',
      'src/renderer/src/components/sessions/SessionPicker.vue',
      'src/renderer/src/components/canvas/CanvasView.vue',
      'src/renderer/src/components/workflow/FeatureList.vue',
      'src/renderer/src/components/workflow/WorkflowBoard.vue',
      'src/renderer/src/composables/use-view-history.ts'
    ]
    const results = await eslint.lintFiles(files)
    const found = results.flatMap((result) =>
      result.messages.filter((message) => /useWindowKey/.test(message.message)).map(() => result.filePath)
    )
    expect(found).toEqual([])
  })
})
