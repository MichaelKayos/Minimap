/** Prüft Vergleichsgrenzen und die unveränderte Wiedergabe abgeschlossener Journalzeilen. */
import { network } from '../../scripts/type-model/network.mjs'
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { contract, similarity } from '../../scripts/type-model/similarity.mjs'
import { replayJournal } from '../../scripts/type-model/journal.mjs'
import { operations, mergeMeasurements } from '../../scripts/type-model/operations.mjs'

test('Signaturen zählen unabhängig von Reihenfolge, mit Parametern, readonly und Optionalität', () => {
  const code = `
interface A { one: number; two?: string; readonly ok:boolean; save(id:string):void }
type B={save(id:string):void; one:number; readonly ok:boolean; /** Kommentar */ two?:string}
interface C { one:number;two?:string;readonly ok:boolean; save(id:number):void }
interface D {one:number;two:string;ok:boolean;save(id:string):void}
interface E extends A {one:number;two?:string;readonly ok:boolean;save(id:string):void}
type F = {one:number;two?:string}
type G={one:number;two?:string;readonly ok:boolean; save(id:string):void; more:boolean}
`
  const source = ts.createSourceFile('types.ts', code, ts.ScriptTarget.Latest, true)
  const data = similarity(source.statements.map((n) => contract(n, {})))
  assert.equal(data.eligible, 5)
  assert.equal(data.pairs.filter((p) => p.score === 1).length, 1)
  assert.ok(!data.pairs.some((p) => p.right === 2 || p.right === 3))
  const near = data.pairs.find((p) => p.right === 6)
  assert.equal(near.score, 0.8)
  assert.deepEqual(near.rightOnly, ['more: boolean'])
})
test('Journal zählt eine Zustellung je ID, überspringt inaktive Tage und lässt den Rest unverändert', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'inspector-journal-'))
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'inbox.jsonl')
  const base = {
    id: randomUUID(),
    threadId: randomUUID(),
    messageId: randomUUID(),
    recipient: 'test',
    responseId: randomUUID(),
    correlationId: randomUUID(),
    status: 'queued',
    updatedAt: 10,
    attempt: 0,
    round: false,
    approved: true,
    delegated: false,
    checkout: null,
    fingerprint: 'secret'
  }
  const line = (row) => JSON.stringify({ version: 1, deliveries: [row] }) + '\n'
  const end = 3 * 86400000
  const text =
    line(base) +
    line({ ...base, updatedAt: 20, status: 'running', firstStartedAt: 20, attempt: 1 }) +
    line({ ...base, status: 'completed', updatedAt: end, firstStartedAt: 20, attempt: 2 }) +
    '{"version":'
  writeFileSync(file, text)
  const { samples, partial } = await replayJournal(file)
  assert.equal(readFileSync(file, 'utf8'), text)
  assert.equal(partial, true)
  assert.equal(samples.length, 2)
  assert.equal(samples[0].counts.running, 1)
  assert.equal(samples[1].total, 1)
  assert.equal(samples[1].retried, 1)
  assert.equal(samples[1].p95, end - 20)
  assert.equal(samples[1].stuck, null)
  assert.equal(samples[1].revision, null)
  assert.deepEqual(operations(samples[1]), samples[1])
  const later = { ...samples[0], capturedAt: new Date(100).toISOString() }
  assert.deepEqual(mergeMeasurements([samples[0], later]), [later])
  assert.equal(mergeMeasurements([...samples, ...samples]).length, 2)
  assert.ok(!JSON.stringify(samples).includes('secret'))
  writeFileSync(file, text + '\n')
  await assert.rejects(replayJournal(file), /Ungültiges/)
})

test('Die Übersicht erhält isolierte Typen, gerichtete Kanten, interne Bezüge und alle Untergruppen', () => {
  const types = Array.from({ length: 60 }, (_, id) => ({
    id,
    name: 'A' + id,
    path: 'src/' + (id < 40 ? 'main' : 'shared') + '/group' + id + '/a.ts',
    links: []
  }))
  types[0].links = [
    { to: 1, label: 'a' },
    { to: 40, label: 'b' },
    { to: 40, label: 'c' }
  ]
  const ids = types.map((t) => t.id)
  const root = network(types, ids)
  assert.equal(root.nodes.length, 2)
  assert.equal(root.edges.find((e) => e.source !== e.target).links.length, 2)
  assert.equal(root.edges.find((e) => e.source === e.target).links.length, 1)
  const group = root.nodes[0]
  const child = network(types, group.ids, group.depth)
  assert.ok(child.nodes.length <= 12)
  assert.deepEqual(
    child.nodes.flatMap((n) => n.ids).sort((a, b) => a - b),
    ids.slice(0, 40)
  )
  assert.equal(child.edges.flatMap((e) => e.links).length, 1)
})

test('Ähnlichkeit ist ungerichtet und bleibt von Typbezügen getrennt', () => {
  const types = Array.from({ length: 6 }, (_, id) => ({
    id,
    name: 'T' + id,
    path: 'src/all/' + (id < 3 ? 'a' : 'b') + '.ts',
    links: []
  }))
  const pairs = [
    { left: 0, right: 4, score: 1, common: ['a', 'b', 'c'], union: 3 },
    { left: 5, right: 1, score: 1, common: ['a', 'b', 'c'], union: 3 }
  ]
  const data = network(
    types,
    types.map((t) => t.id),
    1,
    3,
    pairs
  )
  assert.equal(data.nodes.length, 2)
  assert.equal(data.edges.length, 1)
  assert.equal(data.edges[0].links.length, 2)
  assert.equal(network(types, [0, 1, 2, 3, 4, 5]).edges.length, 0)
})
