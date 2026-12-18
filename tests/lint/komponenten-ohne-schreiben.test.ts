// Komponenten ändern nichts am Backend (architecture/77): Jeder `api.<Bereich>.<Name>` in
// einer Komponente ist verboten, außer den Einträgen, die der Vertrag als lesend
// markiert (`reads: true`, architecture/95). Es gibt keine Ausnahmeliste (architecture/79).
// Die Fälle kommen aus dem Vertrag, damit ein neuer Eintrag nicht unbemerkt durchgeht.
import { describe, expect, it } from 'vitest'
import { contract } from '../../src/shared/contract'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

const eslint = eslintWithoutTypes()

const component = probe.vue
const store = probe.renderer
const composable = probe.composable

async function flagged(filePath: string, expression: string): Promise<boolean> {
  const code = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\nexport const x = ${expression}\n</script>\n<template><span /></template>\n`
    : `export const x = ${expression}\n`
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).some(
    (message) => message.ruleId === 'no-restricted-syntax' && /nichts am Backend/.test(message.message)
  )
}

type Area = Record<string, { kind: string; reads?: boolean }>
const entries = Object.entries(contract as Record<string, Area>).flatMap(([area, members]) =>
  Object.entries(members)
    .filter(([, entry]) => entry.kind !== 'event')
    .map(([name, entry]) => ({ area, name, reads: entry.reads === true, call: `api.${area}.${name}()` }))
)

/** Lesend nach der Marke im Vertrag: Lesen, Fenster, eigene Fläche. */
const reading = entries.filter((entry) => entry.reads).map(({ area, name }) => `${area}.${name}`)
const tolerated = reading

describe('Komponenten ändern nichts am Backend (architecture/77)', { timeout: 60_000 }, () => {
  it('meldet einen ändernden Aufruf in einer Komponente', async () => {
    expect(await flagged(component, 'api.workflow.createTicket({})')).toBe(true)
    expect(await flagged(component, 'api.sessions.archive(id)')).toBe(true)
  })

  it('meldet jeden Eintrag des Vertrags, der nicht lesend markiert ist', async () => {
    const shouldFlag = entries.filter(({ area, name }) => !tolerated.includes(`${area}.${name}`))
    expect(shouldFlag.length).toBeGreaterThan(25)
    for (const { call } of shouldFlag) expect([call, await flagged(component, call)]).toEqual([call, true])
  })

  it('meldet einen neuen Eintrag auch in einem Bereich, aus dem schon etwas erlaubt ist', async () => {
    for (const call of [
      'api.preview.delete()',
      'api.setup.reset()',
      'api.app.setSidebarWidth(1)',
      'api.newSession.start({})'
    ]) {
      expect([call, await flagged(component, call)]).toEqual([call, true])
    }
  })

  it('meldet einen ändernden Aufruf auch im Rückruf, den eine Komponente einem Composable oder einer Fabrik übergibt', async () => {
    for (const expression of [
      'createCanvasDocument({ save: (text) => api.canvas.save({ text }) })',
      'useThing(() => api.setup.run({}))',
      'useThing(async function () { await api.environments.forget(path) })'
    ]) {
      expect([expression, await flagged(component, expression)]).toEqual([expression, true])
    }
  })

  it('liest die Marke aus dem Vertrag: ein lesender Eintrag geht durch, ein ändernder desselben Bereichs nicht', async () => {
    expect(reading).toContain('sessions.list')
    expect(await flagged(component, 'api.sessions.list()')).toBe(false)
    expect(await flagged(component, 'api.sessions.rename({})')).toBe(true)
  })

  it('lässt die lesenden Einträge, Ereignisse und den Host durch', async () => {
    for (const entry of tolerated) {
      const call = `api.${entry}()`
      expect([call, await flagged(component, call)]).toEqual([call, false])
    }
    for (const call of [
      'api.workflow.onSnapshot(() => {})',
      'api.sessions.onChanged(() => {})',
      'api.host.id',
      'api.language'
    ]) {
      expect([call, await flagged(component, call)]).toEqual([call, false])
    }
  })

  it('meldet einen ändernden Aufruf in einem Composable und lässt einen lesenden durch', async () => {
    expect(await flagged(composable, 'api.terminal.showElsewhere(id)')).toBe(true)
    expect(await flagged(composable, 'api.app.missingFiles(paths)')).toBe(false)
  })

  it('gilt nur für Komponenten und Composables: Ein Store darf ändern', async () => {
    expect(await flagged(store, 'api.sessions.archive(id)')).toBe(false)
  })
})
