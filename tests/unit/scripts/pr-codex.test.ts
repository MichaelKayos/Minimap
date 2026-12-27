// Lokale, erfundene Sitzungen für die optionale Codex-Retro.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { codexReport, formatCodex } from '../../../scripts/lib/pr-codex.ts'
import { parseArgs } from '../../../scripts/lib/pr-sessions.mjs'

const source = readFileSync(join(import.meta.dirname, '../../../fixtures/pr-codex/session.jsonl'), 'utf8')
const homes: string[] = []
function setup() {
  const home = mkdtempSync(join(tmpdir(), 'pr-codex-'))
  homes.push(home)
  function put(name: string, value: string, archive = false) {
    const dir = join(home, archive ? 'archived_sessions' : 'sessions/2026/01')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name + '.jsonl'), value)
  }
  const read = (since?: number) =>
    codexReport({
      home,
      roots: ['/repo'],
      remote: 'https://example.org/a.git',
      pr: { head: 'topic', number: 7 },
      since
    })
  return { put, read }
}
afterEach(() => {
  for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true })
})

it('aktiviert Codex nur ausdrücklich und lässt die Branchwahl unverändert', () => {
  const args = ['topic', '--also', 'other', '--no-gh', '--json']
  expect(parseArgs(args)).not.toHaveProperty('codex')
  expect(parseArgs(['--codex', ...args])).toEqual({ ...parseArgs(args), codex: true })
})

it('rechnet den mitgebrachten ersten Zählerstand eines Forks nicht erneut ab', async () => {
  const { put, read } = setup()
  put('parent', source)
  put(
    'fork',
    source
      .replace('"root"', '"fork","forked_from_id":"root"')
      .replace(
        '"total_token_usage"',
        '"last_token_usage":{"input_tokens":10,"cached_input_tokens":6,"output_tokens":1},"total_token_usage"'
      )
  )
  expect((await read()).branch).toMatchObject({ sessions: 2, uncached: 94, cached: 116, output: 27, gaps: 1 })
})

it('verwendet bei Archivkopien den jüngeren Stand und trennt widersprüchliche Familien', async () => {
  const { put, read } = setup()
  put('short', source.split('\n').slice(0, 3).join('\n'))
  put('full', source, true)
  put('mixed', source.replace('"root"', '"mixed","forked_from_id":"root"').replace('topic', 'elsewhere'))
  put('cycle', source.replace('"root"', '"cycle","forked_from_id":"cycle"'))
  const report = await read()
  expect(report.branch).toMatchObject({ sessions: 1, uncached: 60, cached: 90, output: 18 })
  expect(report.unclear.sessions).toBe(2)
})

it('zählt den Hauptlauf einmal, den Fork ab Start und das fremde Projekt gar nicht', async () => {
  const { put, read } = setup()
  put('a', source)
  put('copy', source, true)
  put('other', source.replace('"root"', '"other"').replace('a.git', 'b.git'))
  put(
    'fork',
    source
      .replace(
        '"root"',
        '"child","forked_from_id":"root","source":{"subagent":{"thread_spawn":{"parent_thread_id":"root"}}}'
      )
      .replace('00:00:00', '00:02:30')
      .replace('"topic"', '"pr-7/x"')
      .replace('150', '15')
      .replace('90', '9'),
    true
  )
  const report = await read()
  expect(report.branch).toMatchObject({ sessions: 2, children: 1, uncached: 66, cached: 99, output: 36 })
  expect(report.duplicates).toBe(1)
  expect(formatCodex(report)).toContain('66')
  expect(JSON.stringify(report)).not.toMatch(/root|child"|example.org|repo|topic/)
})
it('ordnet Enkel ohne Branch über ihre Eltern zu und meldet Sitzungen ohne Messung', async () => {
  const { put, read } = setup()
  put('parent', source)
  const child = source.replace('"branch":"topic",', '')
  put('child', child.replace('"root"', '"child","forked_from_id":"root"'))
  put('grandchild', child.replace('"root"', '"grandchild","forked_from_id":"child"').split('\n')[0] ?? '')
  const report = await read()
  expect(report.branch).toMatchObject({ sessions: 3, children: 2, uncached: 120, cached: 180, output: 36, gaps: 1 })
  expect(report.unclear.sessions).toBe(0)
  expect((await read(Date.parse('2026-01-02T00:00:00Z'))).branch.sessions).toBe(0)
})

it('zieht den Stand vor der Zeitgrenze ab und meldet beschädigte Zeilen', async () => {
  const { put, read } = setup()
  put('a', source + '{"type":')
  const report = await read(Date.parse('2026-01-01T00:02:30Z'))
  expect(report.branch).toMatchObject({ uncached: 30, cached: 20, output: 8, gaps: 1 })
})
it('trennt fehlende Eltern und unbekannte Branches, ignoriert andere Branches', async () => {
  const { put, read } = setup()
  put('orphan', source.replace('"root"', '"orphan","forked_from_id":"missing"'))
  put('unknown', source.replace('"branch":"topic",', ''))
  put('other', source.replace('"root"', '"other"').replace('topic', 'elsewhere'))
  const report = await read()
  expect(report.branch.sessions).toBe(0)
  expect(report.unclear.sessions).toBe(2)
})
it('verträgt fehlende Ordner, Zählerrücksetzung und unvollständige Felder', async () => {
  const { put, read } = setup()
  expect((await read()).branch.sessions).toBe(0)
  put('a', source.replace('150', '15').replace('90', '9').replace('18', '1'))
  put('b', source.replace('"root"', '"different"').replace('"input_tokens":150,', ''))
  expect((await read()).branch).toMatchObject({
    uncached: 66,
    cached: 149,
    output: 21,
    resets: 1,
    gaps: 1,
    modelChanges: 2
  })
})
