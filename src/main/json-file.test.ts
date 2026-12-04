import { execFile } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { readJsonFile, writeJsonFile } from './json-file'

let folder: string | undefined
afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

/** Ein eigener Node-Prozess, der `count`-mal dieselbe Datei schreibt. */
function writer(file: string, name: string, count: number): Promise<{ code: number; stderr: string }> {
  const module = pathToFileURL(resolve(import.meta.dirname, 'json-file.ts')).href
  const script = `const { writeJsonFile } = await import(${JSON.stringify(module)});
for (let i = 1; i <= ${count}; i++) writeJsonFile(${JSON.stringify(file)}, { writer: ${JSON.stringify(name)}, i })`
  return new Promise((done) => {
    execFile(process.execPath, ['--input-type=module', '-e', script], (error, _stdout, stderr) =>
      done({ code: error ? Number(error.code ?? 1) : 0, stderr }))
  })
}

describe('JSON-Dateien der App', () => {
  it('schreibt und liest', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    const file = join(folder, 'a', 'b.json')
    writeJsonFile(file, { x: 1 })
    writeJsonFile(file, { x: 2 })
    expect(readJsonFile(file)).toEqual({ x: 2 })
    expect(readdirSync(join(folder, 'a'))).toEqual(['b.json'])
  })

  it('zwei Schreiber auf dieselbe Datei werfen nicht und hinterlassen ganzes JSON', async () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    const file = join(folder, 'state.json')
    const results = await Promise.all([writer(file, 'a', 200), writer(file, 'b', 200)])
    expect(results).toEqual([{ code: 0, stderr: '' }, { code: 0, stderr: '' }])
    const last = readJsonFile(file) as { writer: string; i: number }
    expect(last).toEqual({ writer: expect.stringMatching(/^[ab]$/), i: 200 })
    expect(readdirSync(folder)).toEqual(['state.json'])
  }, 30_000)
})
