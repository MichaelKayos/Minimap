// Komponenten ändern nichts am Backend (technik/138): Jeder `api.<Bereich>.<Name>` in
// einer Komponente ist verboten, außer der Erlaubnisliste in eslint.config.js. Die
// Fälle kommen aus dem Vertrag, damit ein neuer Eintrag nicht unbemerkt durchgeht.
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contract } from '../../src/shared/contract'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

function real(path: string): string {
  if (!existsSync(path)) throw new Error(`${path} gibt es nicht mehr. Der Test braucht eine echte Datei.`)
  return path
}

const component = real('src/renderer/src/components/AppIcon.vue')
const store = real('src/renderer/src/stores/sessions.ts')

async function flagged(filePath: string, expression: string): Promise<boolean> {
  const code = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\nexport const x = ${expression}\n</script>\n<template><span /></template>\n`
    : `export const x = ${expression}\n`
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).some((message) => message.ruleId === 'no-restricted-syntax' && /ändert nichts am Backend/.test(message.message))
}

/** Was in einer Komponente bleiben darf: Bereiche für Fenster und eigene Fläche, einzelne Lesezugriffe. */
const allowedAreas = ['app', 'terminal', 'newSession', 'clipboard', 'search', 'environments', 'preview', 'canvas', 'setup']
const allowedReads = ['sessions.overviews', 'sessions.history', 'workflow.checkRoot', 'workflow.existing']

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

  it('meldet jeden Eintrag des Vertrags, der nicht auf der Erlaubnisliste steht', async () => {
    const shouldFlag = entries.filter(({ area, name }) => !allowedAreas.includes(area) && !allowedReads.includes(`${area}.${name}`))
    expect(shouldFlag.length).toBeGreaterThan(20)
    for (const { call } of shouldFlag) expect([call, await flagged(component, call)]).toEqual([call, true])
  })

  it('lässt die Erlaubnisliste, Ereignisse und den Host durch', async () => {
    const allowed = entries.filter(({ area, name }) => allowedAreas.includes(area) || allowedReads.includes(`${area}.${name}`))
    for (const { call } of allowed) expect([call, await flagged(component, call)]).toEqual([call, false])
    for (const call of ['api.workflow.onSnapshot(() => {})', 'api.sessions.onChanged(() => {})', 'api.host.id', 'api.language']) {
      expect([call, await flagged(component, call)]).toEqual([call, false])
    }
  })

  it('gilt nur für Komponenten: Ein Store darf ändern', async () => {
    expect(await flagged(store, 'api.sessions.archive(id)')).toBe(false)
  })
})
