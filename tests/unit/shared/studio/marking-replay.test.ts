import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { rolldown } from 'rolldown'
import { expect, it } from 'vitest'
import { recordMarking, replayMarking } from '@src/shared/studio/marking-replay'
import { markingTable } from '@src/shared/studio/marking-definition'
import { operatorVersion } from '@src/shared/studio/marking-contract'

const facts = { top: 95, second: 64, keyed: true }
const definition = { ...markingTable, parameters: { ...markingTable.parameters, gap: 32 } }
const expected = { rule: 'ambiguous', decision: 'ambiguous' }
const record = { format: 1, operators: operatorVersion, definition, facts, expected }
const json = JSON.stringify(record)

it('exportiert nur freigegebene Fakten und verwendet den gespeicherten Abstand bei der Wiederholung', () => {
  expect(recordMarking([95, 64, true], 32)).toEqual({ value: json })
  expect(replayMarking(json)).toEqual({
    value: {
      ...expected,
      gap: 32,
      facts,
      trace: [
        { id: 'missing', matched: false },
        { id: 'attached', matched: false },
        { id: 'ambiguous', matched: true }
      ]
    }
  })
  expect(replayMarking(JSON.stringify({ ...record, definition: markingTable }))).toEqual({ reason: 'mismatch' })
  const old = { ...definition, parameters: { ...definition.parameters, auto: 99, gap: 30 } }
  const snapshot = { ...record, definition: old, expected: { rule: 'suggested', decision: 'suggested' } }
  expect(replayMarking(JSON.stringify(snapshot))).toMatchObject({ value: snapshot.expected })
})

it('unterscheidet den fehlenden zweiten Platz von einer unvollständigen Spur', () => {
  const single = recordMarking([90.1, undefined, true], 30)
  if ('reason' in single) throw Error('Spur fehlt')
  expect(replayMarking(single.value)).toMatchObject({ value: { facts: { second: null }, decision: 'attached' } })
  expect(recordMarking([90.11, undefined, true], 30)).toEqual({ reason: 'invalid' })
  expect(recordMarking([90.1, undefined, true], 101)).toEqual({ reason: 'invalid' })
  for (const change of [
    { operators: undefined },
    { operators: 999 },
    { format: 2 },
    { definition: undefined },
    { definition: { ...definition, parameters: { gap: 32 } } },
    { facts: { top: 95, keyed: true } },
    { facts: { ...facts, second: 96 } },
    { facts: { ...facts, keyed: 'true' } },
    { facts: { ...facts, text: 'privat' } },
    { agent: 'privat' },
    { expected: { decision: 'ambiguous' } },
    { definition: { ...definition, version: { major: 2, minor: 0 } } }
  ])
    expect(replayMarking(JSON.stringify({ ...record, ...change }))).toEqual({ reason: 'invalid' })
  expect(replayMarking('{')).toEqual({ reason: 'invalid' })
  expect(replayMarking(' '.repeat(65536) + json)).toEqual({ reason: 'invalid' })
})

it('liefert für dieselbe Prüfspur in zwei frischen Prozessen dasselbe Ergebnis', async () => {
  // Der Bundler übersetzt nur den geprüften Leser. Die Spur bleibt ein Datenargument.
  const build = await rolldown({
    input: resolve(import.meta.dirname, '../../../../src/shared/studio/marking-replay.ts'),
    platform: 'node'
  })
  try {
    const { output } = await build.generate({ format: 'cjs' })
    const read = () => {
      const result = spawnSync(process.execPath, ['--input-type=commonjs', '-', json], {
        input: output[0].code + '\n;console.log(JSON.stringify(module.exports.replayMarking(process.argv[2])))',
        encoding: 'utf8',
        timeout: 5000
      })
      expect(result.status, result.stderr).toBe(0)
      return result.stdout.trim()
    }
    expect(read()).toBe(JSON.stringify(replayMarking(json)))
    expect(read()).toBe(JSON.stringify(replayMarking(json)))
  } finally {
    await build.close()
  }
}, 20000)
