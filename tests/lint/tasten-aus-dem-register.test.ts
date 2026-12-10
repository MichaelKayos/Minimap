// Kürzel von Befehlen kommen aus dem Register (app-rahmen/49): `useKeys` vergleicht die Taste mit `matches`, der
// Handler prüft sie nicht selbst. `useWindowKey` mit eigener Prüfung der Taste behalten nur die Eingabefelder und
// Ansichten aus `ownWindowKeys` in eslint.config.js.
import { describe, expect, it } from 'vitest'
import { commandKeysFile, ownWindowKeys } from '../../eslint.config.js'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

const eslint = eslintWithoutTypes()

async function findings(filePath: string, code: string, pattern: RegExp): Promise<number> {
  const source = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\n${code}\n</script>\n<template><span /></template>\n`
    : `${code}\n`
  const [result] = await eslint.lintText(source, { filePath })
  return (result?.messages ?? []).filter(
    (message) => message.ruleId === 'no-restricted-syntax' && pattern.test(message.message)
  ).length
}

const useWindowKey = 'declare function useWindowKey(run: (event: KeyboardEvent) => void): void\n'
const useKeys = 'declare function useKeys(handlers: object, options?: object): void\n'

describe('Tasten aus dem Register (app-rahmen/49)', { timeout: 30_000 }, () => {
  it('meldet useWindowKey außerhalb der genannten Eingabefelder', async () => {
    const call = `${useWindowKey}useWindowKey((event) => void event)`
    for (const file of [probe.vue, 'src/renderer/src/workflow/probe.ts', 'src/renderer/src/composables/use-probe.ts']) {
      expect([file, await findings(file, call, /useKeys/)]).toEqual([file, 1])
    }
    expect(ownWindowKeys.length).toBeGreaterThan(0)
    for (const file of [commandKeysFile, ...ownWindowKeys]) {
      expect([file, await findings(file, call, /useKeys/)]).toEqual([file, 0])
    }
  })

  it.each([
    "useKeys({ 'board-filter': (event: KeyboardEvent) => event.key === '/' })",
    "useKeys({ 'board-filter': (event: { code: string }) => void event.code })",
    "useKeys({ 'board-filter': () => void (window.event as KeyboardEvent).keyCode })"
  ])('meldet einen Handler, der die Taste selbst prüft: %s', async (call) => {
    expect(await findings(probe.vue, `${useKeys}${call}`, /prüft die Taste nicht selbst/)).toBe(1)
  })

  it('lässt einen Handler durch, der nur den Ort der Taste liest', async () => {
    const call = `${useKeys}useKeys({ 'board-filter': ({ target }: { target: unknown }) => !!target })`
    expect(await findings(probe.vue, call, /prüft die Taste nicht selbst/)).toBe(0)
  })
})
