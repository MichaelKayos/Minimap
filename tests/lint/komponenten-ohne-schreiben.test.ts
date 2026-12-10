// Komponenten ändern nichts am Backend (technik/138): Jeder `api.<Bereich>.<Name>` in
// einer Komponente ist verboten, außer der Erlaubnisliste in eslint.config.js. Die
// Fälle kommen aus dem Vertrag, damit ein neuer Eintrag nicht unbemerkt durchgeht.
import { describe, expect, it } from 'vitest'
import { componentApiAllowed, componentApiTemporary } from '../../eslint.config.js'
import { contract } from '../../src/shared/contract'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

const eslint = eslintWithoutTypes()

const component = probe.vue
const store = probe.renderer

async function flagged(filePath: string, expression: string): Promise<boolean> {
  const code = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\nexport const x = ${expression}\n</script>\n<template><span /></template>\n`
    : `export const x = ${expression}\n`
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).some(
    (message) => message.ruleId === 'no-restricted-syntax' && /ändert nichts am Backend/.test(message.message)
  )
}

/** Die Einträge je Bereich aus eslint.config.js als `bereich.name`. */
const flatten = (areas: Record<string, string[]>): string[] =>
  Object.entries(areas).flatMap(([area, names]) => names.map((name) => `${area}.${name}`))
/** Einzelne Einträge, die in einer Komponente bleiben dürfen: Lesen, Fenster, eigene Fläche. Keine Bereiche. */
const allowed = flatten(componentApiAllowed)
/** Vorläufig: ändern Daten und stehen noch in Komponenten (technik/146). Die Liste wird nur kürzer. */
const temporary = flatten(componentApiTemporary)
const tolerated = [...allowed, ...temporary]

type Area = Record<string, { kind: string }>
const entries = Object.entries(contract as Record<string, Area>).flatMap(([area, members]) =>
  Object.entries(members)
    .filter(([, entry]) => entry.kind !== 'event')
    .map(([name]) => ({ area, name, call: `api.${area}.${name}()` }))
)

describe('Komponenten ändern nichts am Backend (technik/138)', { timeout: 60_000 }, () => {
  it('meldet einen ändernden Aufruf in einer Komponente', async () => {
    expect(await flagged(component, 'api.workflow.createTicket({})')).toBe(true)
    expect(await flagged(component, 'api.sessions.archive(id)')).toBe(true)
  })

  it('meldet jeden Eintrag des Vertrags, der nicht einzeln erlaubt ist', async () => {
    const shouldFlag = entries.filter(({ area, name }) => !tolerated.includes(`${area}.${name}`))
    expect(shouldFlag.length).toBeGreaterThan(40)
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

  it('nennt nur Einträge, die der Vertrag kennt, und keinen doppelt', () => {
    const known = entries.map(({ area, name }) => `${area}.${name}`)
    expect(tolerated.filter((entry) => !known.includes(entry))).toEqual([])
    expect(new Set(tolerated).size).toBe(tolerated.length)
  })

  it('lässt die erlaubten und die vorläufigen Einträge, Ereignisse und den Host durch', async () => {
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

  it('gilt nur für Komponenten: Ein Store darf ändern', async () => {
    expect(await flagged(store, 'api.sessions.archive(id)')).toBe(false)
  })
})
