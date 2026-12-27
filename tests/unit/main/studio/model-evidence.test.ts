import { expect, it } from 'vitest'
import { readModelEvidence } from '@src/main/studio/model-evidence'
import { absolutePath } from '@src/shared/brands'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'

const environment = absolutePath('/minimap')
const code = 'src/shared/studio/marking-definition.ts'
const test = 'tests/unit/shared/studio/reanchor.test.ts'
const docs = '.scratch/design-studio/issues/19-reanchoring.md'
const rule = 'export const markingTable = {'
const requirement = '---\nstudio: "studio:assignTarget"\n---\n- [x] Entscheidung: Beispiel'

it('liest nur die drei bekannten Einträge des gewählten Projekts und liefert keine Inhalte', async () => {
  const text = new Map([
    [code, '// Privat\r\n' + rule],
    [test, "describe('studio:assignTarget · Vertrag der deklarativen Markierungsregel', () => {"],
    [docs, requirement]
  ])
  const calls: string[] = []
  const readText: EnvironmentFiles['readText'] = async (root, path, options) => {
    expect(root).toBe(environment)
    expect(options?.maxBytes).toBe(128_000)
    calls.push(path)
    return { text: text.get(path) ?? '', version: String(calls.length) }
  }
  expect(await readModelEvidence({ readText }, environment)).toEqual([
    { kind: 'code', path: code, line: 2, revision: '1' },
    { kind: 'test', path: test, line: 1, revision: '2' },
    { kind: 'docs', path: docs, line: 4, revision: '3' }
  ])
  expect(calls).toEqual([code, test, docs])
})

it('erkennt externe Änderungen und verwirft veraltete, doppelte und fremde Zuordnungen', async () => {
  let source = { text: rule, version: 'a' }
  const readText: EnvironmentFiles['readText'] = async (_, path) => {
    if (path === code) return source
    if (path === docs) return { text: requirement.replace('assignTarget', 'other'), version: 'd' }
    return { reason: 'outside' }
  }
  const read = () => readModelEvidence({ readText }, environment)
  expect(await read()).toEqual([{ kind: 'code', path: code, line: 1, revision: 'a' }])
  source = { text: '\n\n' + rule, version: 'b' }
  expect(await read()).toEqual([{ kind: 'code', path: code, line: 3, revision: 'b' }])
  source = { text: rule + '\n' + rule, version: 'c' }
  expect(await read()).toEqual([])
  source = { text: '// ' + rule, version: 'd' }
  expect(await read()).toEqual([])
})

it('erfindet bei fehlenden Quellen keine Historie', async () => {
  expect(await readModelEvidence({ readText: async () => ({ reason: 'missing' }) }, environment)).toEqual([])
})
