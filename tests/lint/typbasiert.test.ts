// Typbasierte Regeln (codebase-quality/65): ein vergessenes Promise und ein `switch`,
// dem ein Fall der Vereinigung fehlt, lassen `npm run lint` scheitern. ESLint prüft
// den Text, als stünde er in einer echten Datei: Nur die kennt ein tsconfig, und
// ohne tsconfig gibt es keine Typen.
import { existsSync } from 'node:fs'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ cwd: process.cwd() })

const typed = [
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/no-misused-promises',
  '@typescript-eslint/switch-exhaustiveness-check'
]

/** Nur die Befunde der drei Regeln; Parserfehler zählen mit, damit kein Fall still durchgeht. */
async function findings(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === null || typed.includes(message.ruleId))
    .map((message) => `${message.ruleId}`)
}

function real(path: string): string {
  if (!existsSync(path)) throw new Error(`${path} gibt es nicht mehr. Der Test braucht eine echte Datei.`)
  return path
}

const main = real('src/main/environment/folders.ts')
const shared = real('src/shared/host.ts')
const renderer = real('src/renderer/src/shell/format.ts')
const vue = real('src/renderer/src/components/frame/AppIcon.vue')
const files = [main, shared, renderer, vue]

/** Der Text als Inhalt der Datei; in .vue-Dateien steht er im Skript. */
function source(file: string, code: string): string {
  return file.endsWith('.vue')
    ? `<script setup lang="ts">\n${code}\n</script>\n<template><span /></template>\n`
    : `${code}\n`
}

const job = 'async function job(): Promise<void> {}\n'

// Der erste Aufruf baut das Typprogramm; unter Last dauert das.
describe('Typbasierte Regeln (codebase-quality/65)', { timeout: 120_000 }, () => {
  it.each(files)('meldet in %s den Aufruf einer async-Funktion ohne await, void oder catch', async (file) => {
    expect(await findings(file, source(file, `${job}job()`))).toEqual(['@typescript-eslint/no-floating-promises'])
  })

  it.each(files)('lässt in %s await, void und catch durch', async (file) => {
    const code = `${job}void job()\njob().catch(() => undefined)\nexport async function run(): Promise<void> {\n  await job()\n}`
    expect(await findings(file, source(file, code))).toEqual([])
  })

  it('meldet ein Promise, wo ein Rückruf ohne Ergebnis erwartet wird', async () => {
    expect(await findings(main, `${job}setTimeout(job, 10)`)).toEqual(['@typescript-eslint/no-misused-promises'])
  })

  it.each(files)('meldet in %s ein switch über eine Vereinigung, dem ein Fall fehlt', async (file) => {
    const code =
      "export function word(kind: 'a' | 'b' | 'c'): string {\n  switch (kind) {\n    case 'a': return 'A'\n    case 'b': return 'B'\n    default: return '?'\n  }\n}"
    expect(await findings(file, source(file, code))).toEqual(['@typescript-eslint/switch-exhaustiveness-check'])
  })

  it('lässt ein switch mit allen Fällen durch', async () => {
    const code =
      "export function word(kind: 'a' | 'b'): string {\n  switch (kind) {\n    case 'a': return 'A'\n    case 'b': return 'B'\n  }\n}"
    expect(await findings(main, code)).toEqual([])
  })
})
