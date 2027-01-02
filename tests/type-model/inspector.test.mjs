/** Prüft Testzählung und Nachweise des vorhandenen Soll-Ist-Berichts. */
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { declarations } from '../../scripts/type-model/suite.mjs'
import { architecture } from '../../scripts/type-model/architecture.mjs'

test('Zählt parametrisierte Deklarationen einmal und trennt Schritte, Hooks und Markierungen', () => {
  const data = declarations(
    'example.test.ts',
    `
 import {it as check} from 'vitest'
 test.describe('Gruppe',()=>{test('Fall',()=>{test.step('Schritt',()=>{})})})
 test.beforeEach(()=>{})
 check.each([1,2])('Wert',()=>{})
 it.todo('offen')
 it.skip('pausiert',()=>{})
 test.only('einzeln',()=>{})
 // it('Kommentar',()=>{})
 `
  )
  assert.deepEqual(data, { cases: 5, each: 1, skip: 1, todo: 1, only: 1 })
})
test('Der Review unterscheidet den ursprünglichen Befund und die spätere Nachprüfung', () => {
  const data = architecture()
  assert.equal(data.findings.length, 11)
  assert.equal(data.findings.filter((f) => f.update).length, 4)
  assert.match(data.findings.find((f) => f.id === '9').update, /fünf Phasen/)
  assert.equal(data.churn[0].commits, 278)
})
