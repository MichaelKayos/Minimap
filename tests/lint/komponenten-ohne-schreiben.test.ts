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

const component = real('src/renderer/src/components/frame/AppIcon.vue')
const store = real('src/renderer/src/stores/sessions.ts')

async function flagged(filePath: string, expression: string): Promise<boolean> {
  const code = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\nexport const x = ${expression}\n</script>\n<template><span /></template>\n`
    : `export const x = ${expression}\n`
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).some(
    (message) => message.ruleId === 'no-restricted-syntax' && /ändert nichts am Backend/.test(message.message)
  )
}

/** Einzelne Einträge, die in einer Komponente bleiben dürfen: Lesen, Fenster, eigene Fläche. Keine Bereiche. */
const allowed = [
  'app.openExternal',
  'app.showMenu',
  'app.showStartPage',
  'environments.recent',
  'environments.choose',
  'environments.open',
  'environments.openBeside',
  'environments.chooseBeside',
  'newSession.form',
  'newSession.choices',
  'newSession.folders',
  'newSession.claudeDefaults',
  'newSession.writeTerminal',
  'newSession.resizeTerminal',
  'newSession.closeTerminal',
  'clipboard.readText',
  'clipboard.readPaste',
  'clipboard.writeText',
  'terminal.attach',
  'terminal.write',
  'terminal.resize',
  'terminal.sendScreen',
  'preview.show',
  'preview.openFile',
  'canvas.show',
  'canvas.watchFiles',
  'search.start',
  'search.stop',
  'setup.status',
  'setup.plan',
  'sessions.overviews',
  'sessions.history',
  'workflow.checkRoot',
  'workflow.existing'
]
/** Vorläufig: ändern Daten und stehen noch in Komponenten (technik/146). Die Liste wird nur kürzer. */
const temporary = [
  'preview.save',
  'canvas.save',
  'setup.run',
  'setup.markOffered',
  'setup.dismissHint',
  'environments.forget',
  'environments.restore',
  'newSession.resetChoices'
]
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
