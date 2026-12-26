// `v-html` nur, wo das HTML geprüft maskiert ist (security/10): Code und Markdown der Vorschau. Die Sicherheit
// selbst prüft tests/unit/renderer/src/preview/untrusted-html.test.ts.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const component =
  '<script setup lang="ts">\nconst html = \'\'\n</script>\n<template><div v-html="html"></div></template>\n'
const vHtml = async (file: string) =>
  (await findings(file, component)).filter((finding) => finding.startsWith('vue/no-v-html'))

describe('v-html nur für abgesichertes HTML (security/10)', { timeout: 30_000 }, () => {
  it('meldet v-html in einer Komponente', async () => {
    expect(await vHtml(probe.vue)).toHaveLength(1)
  })

  it.each([
    'src/renderer/src/components/preview/FilePreviewCode.vue',
    'src/renderer/src/components/preview/MarkdownView.vue',
    'src/renderer/src/phone/components/chat/MessageText.vue'
  ])('erlaubt die geprüfte Stelle %s', async (file) => {
    expect(await vHtml(file)).toEqual([])
  })

  // Die Ausnahme in eslint.config.js gilt je Datei. Hier gilt sie je Stelle: Wer in einer dieser Dateien ein weiteres
  // `v-html` setzt, wird hier gestoppt und muss sein HTML prüfen (und die Zahl samt Grund nennen).
  const places: Record<string, number> = {
    'src/renderer/src/components/preview/FilePreviewCode.vue': 2,
    'src/renderer/src/components/preview/MarkdownView.vue': 1,
    // Markdown einer Nachricht, maskiert und ohne Ziele (tests/unit/renderer/src/phone/components/chat/ChatMessage.test.ts).
    'src/renderer/src/phone/components/chat/MessageText.vue': 1
  }
  const countIn = (text: string): number => text.match(/\bv-html\s*=/g)?.length ?? 0

  it.each(Object.entries(places))('zählt in %s genau %i Stellen mit v-html', (file, expected) => {
    expect(countIn(readFileSync(file, 'utf8'))).toBe(expected)
  })

  it('findet v-html unter src/renderer nur in den Dateien der Liste', () => {
    const used = readdirSync('src/renderer', { recursive: true, encoding: 'utf8' })
      .map((file) => `src/renderer/${file.replaceAll('\\', '/')}`)
      .filter((file) => file.endsWith('.vue') && countIn(readFileSync(file, 'utf8')) > 0)

    expect(used.toSorted()).toEqual(Object.keys(places).toSorted())
  })

  it('zählt auch eine zweite Stelle in derselben Datei', () => {
    expect(countIn('<div v-html="a"></div><p v-html = "b"></p>')).toBe(2)
  })
})
