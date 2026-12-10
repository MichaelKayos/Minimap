// Komponenten ändern nichts am Backend (technik/138): Jeder `api.<Bereich>.<Name>` in
// einer Komponente ist verboten, außer den Einträgen, die der Vertrag als lesend
// markiert (`reads: true`, technik/172), und der vorläufigen Liste in eslint.config.js.
// Die Fälle kommen aus dem Vertrag, damit ein neuer Eintrag nicht unbemerkt durchgeht.
import { describe, expect, it } from 'vitest'
import { componentApiTemporary } from '../../eslint.config.js'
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

type Area = Record<string, { kind: string; reads?: boolean }>
const entries = Object.entries(contract as Record<string, Area>).flatMap(([area, members]) =>
  Object.entries(members)
    .filter(([, entry]) => entry.kind !== 'event')
    .map(([name, entry]) => ({ area, name, reads: entry.reads === true, call: `api.${area}.${name}()` }))
)

/** Lesend nach der Marke im Vertrag: Lesen, Fenster, eigene Fläche. */
const reading = entries.filter((entry) => entry.reads).map(({ area, name }) => `${area}.${name}`)
/** Vorläufig: ändern Daten und stehen noch in Komponenten (technik/146). Die Liste wird nur kürzer. */
const temporary = Object.entries(componentApiTemporary).flatMap(([area, names]) =>
  names.map((name) => `${area}.${name}`)
)
const tolerated = [...reading, ...temporary]

describe('Komponenten ändern nichts am Backend (technik/138)', { timeout: 60_000 }, () => {
  it('meldet einen ändernden Aufruf in einer Komponente', async () => {
    expect(await flagged(component, 'api.workflow.createTicket({})')).toBe(true)
    expect(await flagged(component, 'api.sessions.archive(id)')).toBe(true)
  })

  it('meldet jeden Eintrag des Vertrags, der nicht lesend markiert und nicht vorläufig ist', async () => {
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

  it('nennt vorläufig nur ändernde Einträge, die der Vertrag kennt, und keinen doppelt', () => {
    const changing = entries.filter((entry) => !entry.reads).map(({ area, name }) => `${area}.${name}`)
    expect(temporary.filter((entry) => !changing.includes(entry))).toEqual([])
    expect(new Set(temporary).size).toBe(temporary.length)
  })

  it('liest die Marke aus dem Vertrag: ein lesender Eintrag geht durch, ein ändernder desselben Bereichs nicht', async () => {
    expect(reading).toContain('sessions.list')
    expect(await flagged(component, 'api.sessions.list()')).toBe(false)
    expect(await flagged(component, 'api.sessions.rename({})')).toBe(true)
  })

  it('lässt die lesenden und die vorläufigen Einträge, Ereignisse und den Host durch', async () => {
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
