// Die Ausgangslage „claude fehlt“ über die Grenze zweier Fälle hinweg (tests/e2e/support/logged-errors.mjs).
import { afterEach, describe, expect, it } from 'vitest'
import {
  awaitFirstPoll,
  beginCaseErrors,
  finishCaseErrors,
  noteAppLaunch,
  noteClaudeBetweenCases,
  recordMainLine
} from '../../e2e/support/logged-errors.mjs'

const pollFails = (message = 'spawn claude ENOENT') => {
  const line = JSON.stringify({ level: 'error', operation: 'Status der Sessions abfragen', message })
  recordMainLine({ type: () => 'log', text: () => line } as never)
}
const missingFile = "ENOENT: no such file or directory, open '/tmp/e2e/agents.json'"
/** Wie `waitUntil` des Gerüsts, ohne Uhr: prüft höchstens fünfmal. */
const until = async (condition: () => unknown) => {
  for (let attempt = 0; attempt < 5; attempt++) if (await condition()) return
  throw new Error('zu spät')
}

describe('E2E: Fehler der Ausgangslage „claude fehlt“', () => {
  afterEach(() => {
    finishCaseErrors()
    noteAppLaunch()
  })

  it('erlaubt die gescheiterte Abfrage zwischen zwei Fällen, auch wenn `beforeAll` claude schon wiederherstellt', () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    pollFails()
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors()).toEqual([])
  })

  it('meldet sie weiter, wenn claude seit dem letzten Fall da war', () => {
    noteClaudeBetweenCases({ claudeMissing: false })
    pollFails()
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors().join('\n')).toContain('spawn claude ENOENT')
  })

  it('erlaubt sie nur dem nächsten Fall, nicht dem übernächsten', () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    beginCaseErrors({ claudeMissing: false })
    finishCaseErrors()
    beginCaseErrors({ claudeMissing: false })
    pollFails()
    expect(finishCaseErrors().join('\n')).toContain('spawn claude ENOENT')
  })
  it('meldet denselben Fehler, wenn er erst im Fall entsteht und claude nur in der Pause fehlte', () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    beginCaseErrors({ claudeMissing: false })
    pollFails()
    expect(finishCaseErrors().join('\n')).toContain('spawn claude ENOENT')
  })

  it('erlaubt ihn im ganzen Fall, solange claude fehlt', () => {
    beginCaseErrors({ claudeMissing: true })
    pollFails()
    expect(finishCaseErrors({ claudeMissing: true })).toEqual([])
  })

  it('meldet einen Dateifehler derselben Abfrage, in der Pause wie im Fall', () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    pollFails(missingFile)
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors().join('\n')).toContain('agents.json')
    beginCaseErrors({ claudeMissing: true })
    pollFails(missingFile)
    expect(finishCaseErrors().join('\n')).toContain('agents.json')
  })

  it('übergibt die Ausgangslage vom Ende eines Falls an die Pause vor dem nächsten', () => {
    beginCaseErrors({ claudeMissing: true })
    finishCaseErrors({ claudeMissing: true })
    pollFails()
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors()).toEqual([])
  })
})

describe('E2E: Warten auf die erste Abfrage, bevor der Fall beginnt', () => {
  afterEach(() => {
    beginCaseErrors({ claudeMissing: false })
    finishCaseErrors()
    noteAppLaunch()
  })

  /** Die App mit einer Seite, deren Übersicht `known` beantwortet; `drain` läuft beim Einholen der Konsolenzeilen. */
  const session = (known: () => boolean, drain = () => {}) =>
    ({ app: { windows: () => [], evaluate: async () => drain() }, current: { evaluate: async () => known() } }) as never

  it('wartet, bis die Zeile der schon laufenden Abfrage da ist; sie zählt dann zur Pause', async () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    let asked = 0
    const known = () => {
      if (++asked === 3) pollFails()
      return false
    }
    await awaitFirstPoll(session(known), false, until)
    expect(asked).toBe(3)
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors()).toEqual([])
  })

  it('wartet, bis eine Abfrage gelang, und holt dann eine Zeile von davor noch ein', async () => {
    noteClaudeBetweenCases({ claudeMissing: true })
    let asked = 0
    const known = () => ++asked === 2
    let drained = false
    const drain = () => {
      drained = true
      pollFails()
    }
    await awaitFirstPoll(session(known, drain), false, until)
    expect({ asked, drained }).toEqual({ asked: 2, drained: true })
    beginCaseErrors({ claudeMissing: false })
    expect(finishCaseErrors()).toEqual([])
  })

  it('wartet nicht, wenn claude weiter fehlt, nie fehlte oder die App den Fehler schon gemeldet hat', async () => {
    let asked = 0
    const known = () => ++asked > 0
    noteClaudeBetweenCases({ claudeMissing: false })
    await awaitFirstPoll(session(known), false, until)
    noteClaudeBetweenCases({ claudeMissing: true })
    await awaitFirstPoll(session(known), true, until)
    pollFails()
    await awaitFirstPoll(session(known), false, until)
    expect(asked).toBe(0)
    // Eine neu gestartete App meldet den Fehler wieder.
    noteAppLaunch()
    await awaitFirstPoll(session(known), false, until)
    expect(asked).toBe(1)
  })
})
