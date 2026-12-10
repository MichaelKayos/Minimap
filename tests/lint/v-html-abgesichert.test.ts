// `v-html` nur, wo das HTML geprüft maskiert ist (codebase-quality/88): Code und Markdown der Vorschau. Die Sicherheit
// selbst prüft tests/unit/renderer/src/preview/untrusted-html.test.ts.
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const component =
  '<script setup lang="ts">\nconst html = \'\'\n</script>\n<template><div v-html="html"></div></template>\n'
const vHtml = async (file: string) =>
  (await findings(file, component)).filter((finding) => finding.startsWith('vue/no-v-html'))

describe('v-html nur für abgesichertes HTML (codebase-quality/88)', { timeout: 30_000 }, () => {
  it('meldet v-html in einer Komponente', async () => {
    expect(await vHtml(probe.vue)).toHaveLength(1)
  })

  it.each([
    'src/renderer/src/components/preview/FilePreviewCode.vue',
    'src/renderer/src/components/preview/MarkdownView.vue'
  ])('erlaubt die geprüfte Stelle %s', async (file) => {
    expect(await vHtml(file)).toEqual([])
  })
})
