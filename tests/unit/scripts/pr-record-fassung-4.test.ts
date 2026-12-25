/** Einen mit Azure DevOps gekoppelten Datensatz (Fassung 4, azure-devops/10) lassen die Skripte der Skills, wie er ist. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newerVersion, parseRecordFile } from '../../../scripts/lib/pr-record.mjs'

vi.setConfig({ testTimeout: 60_000 })
const script = join(process.cwd(), '.claude/skills/claim-pr/pr-record.mjs')
const paired = `---
schema_version: 4
id: pr-csv
title: CSV
branch: feature/csv
base: main
github: null
azure_devops:
  repository: nordlicht/App/app
  number: 12
  state: open
  draft: false
  head_sha: null
---

# CSV
`
let dir: string
let folder: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'minimap-akte-'))
  folder = join(dir, '.minimap', 'pull-requests')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'pr-csv.md'), paired)
})
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
const run = (args: string[], input = '') =>
  spawnSync(process.execPath, [script, ...args, '--dir', dir], { encoding: 'utf8', input })
const pull = { number: 5, id: 'x', title: 'CSV', headRefName: 'feature/neu', body: '<!-- minimap-pr: pr-csv -->' }

it.each([
  ['--set', ['--set', '--id', 'pr-csv', '--stage', 'design'], '', 1],
  ['--migrate', ['--migrate'], '', 0],
  ['einen PR von GitHub mit derselben ID', ['--sync'], JSON.stringify(pull), 1]
] as const)('ändert ihn nicht über %s und nennt den Grund', (_name, args, input, status) => {
  const ran = run([...args], input)
  expect(ran.status).toBe(status)
  expect(ran.stderr).toContain('Fassung 4 ändert nur Minimap')
  expect(readdirSync(folder)).toEqual(['pr-csv.md'])
  expect(readFileSync(join(folder, 'pr-csv.md'), 'utf8')).toBe(paired)
})
it('liest ihn nicht, statt ihn zurückzustufen', () => {
  expect(newerVersion(paired)).toBe(4)
  expect(parseRecordFile(paired)).toBeNull()
  expect(newerVersion(paired.replace('schema_version: 4', 'schema_version: 3'))).toBeNull()
  expect(newerVersion('# Ohne Kopf')).toBeNull()
})
